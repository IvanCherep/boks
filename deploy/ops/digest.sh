#!/usr/bin/env bash
# Daily letters (docs/notifications.md). Once a day from cron, 11:00 Moscow:
# everyone with something new since their last letter gets one, within the
# day's mail budget (MAIL_DAILY_LIMIT, the same mark ops/alerts.sh guards),
# shared with sign-in codes, so a reserve is always left for those; whoever does not fit
# gets tomorrow's letter, which carries today's news too (up to three days).
#
#   ops/digest.sh            send
#   ops/digest.sh --dry      count who would get a letter, send nothing
#
# The batch (addresses included) never touches the disk: it goes from the
# database straight into the mailer container, which holds the Resend key.
set -uo pipefail
cd "$(dirname "$0")/.."
DAILY_LIMIT=${MAIL_DAILY_LIMIT:-5000}    # paid Resend plan since 2026-12-03, no daily cap; free was 100
RESERVE=${DIGEST_RESERVE:-200}            # kept for sign-in codes
MAX=${DIGEST_MAX:-2000}                   # never more than this in one run

psql() { docker compose exec -T db psql -U postgres -h localhost -At -v ON_ERROR_STOP=1 "$@"; }

[ -f mailer/digest.mjs ] || { echo "digest: mailer/digest.mjs missing (released by deploy/release.sh)" >&2; exit 1; }

day=$(date -u +%Y-%m-%d)
auth_today=$(docker compose logs mailer --since "${day}T00:00:00Z" 2>/dev/null | grep -c '"event":"sent"' || true)
letters_today=$(psql -c "select public.boks_notification_sent_since('${day}T00:00:00Z');" | tail -1)
budget=$(( DAILY_LIMIT - RESERVE - auth_today - ${letters_today:-0} ))
[ "$budget" -gt "$MAX" ] && budget=$MAX
until=$(date -u +%Y-%m-%dT%H:%M:%SZ)

if [ "${1:-}" = "--dry" ]; then
  # Read-only: the batch function also gives recipients a preferences row, so roll it back.
  count=$(psql -c "begin;" -c "select jsonb_array_length(public.boks_notification_digest_batch('$until', 1000));" -c "rollback;" | grep -E '^[0-9]+$' | tail -1)
  echo "digest dry run: ${count:-0} people have news; budget now $budget (sign-in today $auth_today, letters today ${letters_today:-0})"
  exit 0
fi

if [ "$budget" -le 0 ]; then
  echo "$(date -Is) digest: no budget (sign-in $auth_today, letters ${letters_today:-0}); carried over"
  ops/notify.sh "⚠️ Ежедневные письма сегодня не ушли: исчерпан запас писем Resend (входов $auth_today, писем ${letters_today:-0}). Уйдут завтра." || true
  exit 0
fi

result=$(psql -c "select public.boks_notification_digest_batch('$until', $budget);" \
  | docker compose exec -T mailer node /mailer/digest.mjs)
status=$?
sent_json=$(printf '%s\n' "$result" | tail -1)
if [ $status -ne 0 ] || ! printf '%s' "$sent_json" | grep -q '^{"sent":'; then
  echo "$(date -Is) digest: the sender failed" >&2
  ops/notify.sh "🔴 <b>Ежедневные письма не ушли.</b> Лог: /var/log/boks-ops.log, docker compose exec mailer node /mailer/digest.mjs" || true
  exit 1
fi
# Only uuids and Resend ids in it; still checked before it meets SQL.
if printf '%s' "$sent_json" | grep -q "'"; then echo "digest: unexpected quote in result" >&2; exit 1; fi
recorded=$(psql -c "select public.boks_notification_digest_sent('$until', '$(printf '%s' "$sent_json" | sed 's/^{"sent":\(.*\),"failed":[0-9]*}$/\1/')'::jsonb);" | tail -1)
failed=$(printf '%s' "$sent_json" | sed -n 's/.*"failed":\([0-9]*\)}$/\1/p')
echo "$(date -Is) digest: sent ${recorded:-0}, failed ${failed:-0}, budget $budget"
if [ "${failed:-0}" -gt 0 ]; then
  ops/notify.sh "⚠️ Ежедневные письма: отправлено ${recorded:-0}, не ушло ${failed}. Уйдут завтра." || true
fi
