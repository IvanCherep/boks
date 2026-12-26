#!/usr/bin/env bash
# Runs every minute from cron. Each check reports once when it goes wrong and
# once when it recovers (state files in $STATE), never on every run.
set -uo pipefail
cd "$(dirname "$0")/.."
STATE=${BOKS_OPS_STATE:-/var/lib/boks-ops}
mkdir -p "$STATE"
# Every `docker compose` call costs a third of a second of CPU, and a dozen of
# them each minute held the server at 70% for four seconds: ask once, and look
# at what changes slowly (events in 6 hours, letters in a day) every ten minutes.
tenth=0; case "$(date +%M)" in ?0) tenth=1 ;; esac
notify() { ops/notify.sh "$1" || true; }

# alert <id> <is_bad 0|1> <message when bad> <message when recovered>
alert() {
  local id=$1 bad=$2 on=$3 off=$4 flag="$STATE/$1.alert"
  if [ "$bad" = 1 ] && [ ! -f "$flag" ]; then
    date +%s > "$flag"; notify "🔴 $on"
  elif [ "$bad" = 0 ] && [ -f "$flag" ]; then
    local since=$(( ( $(date +%s) - $(cat "$flag") ) / 60 ))
    rm -f "$flag"; notify "✅ $off (было ${since} мин)"
  fi
}

# 0. Commands from the team group (/stats, /online, /server): the relay calls
# /api/ops/bot and Caddy hands it to ops/bot.py --serve. Kept running here: the
# lock makes it one, and a stopped one (or one that left after a release) is
# back within a minute.
setsid flock -n /tmp/boks-bot.lock python3 ops/bot.py --serve >> /var/log/boks-ops.log 2>&1 < /dev/null &

# 1. Every service is running. During a release (ops/switch.sh, flags/deploying,
# at most 15 minutes old) an app copy being recreated is expected, not an outage.
deploying=0
[ -f flags/deploying ] && [ $(( $(date +%s) - $(cat flags/deploying) )) -lt 900 ] && deploying=1
services=$(docker compose ps --all --format '{{.Service}} {{.State}} {{.Name}}')
down=$(echo "$services" | awk -v d=$deploying '$1!="mail" && $1!="embedder" && $2!="running" && !(d && $1 ~ /^app-/){print $1" ("$2")"}' | paste -sd, -)
alert services "$([ -n "$down" ] && echo 1 || echo 0)" "<b>Не работают сервисы:</b> $down" "Все сервисы снова работают"

# 2. A service keeps restarting (more than 3 restarts in total since it was created).
restarts=$(echo "$services" | awk '$2!="exited" && $2!="created"{print $3}' | xargs -r docker inspect -f '{{.Name}} {{.RestartCount}}' | awk '$2>3{sub("/boks-","",$1); print $1" ×"$2}' | paste -sd, -)
alert restarts "$([ -n "$restarts" ] && echo 1 || echo 0)" "<b>Сервис перезапускается:</b> $restarts" "Перезапуски прекратились"

# 3. Disk and memory.
disk=$(df --output=pcent / | tail -1 | tr -dc 0-9)
alert disk "$([ "$disk" -ge 80 ] && echo 1 || echo 0)" "<b>Диск занят на ${disk}%</b> (порог 80%)" "Диск в норме: ${disk}%"
mem=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
alert memory "$([ "$mem" -lt 300 ] && echo 1 || echo 0)" "<b>Мало свободной памяти:</b> ${mem} МБ" "Память в норме: ${mem} МБ"

# 4. Sign-in emails (deploy/mailer): a send that failed on both senders, or a fallback to .com.
mail_log=$(docker compose logs mailer --since 70s 2>/dev/null)
failed=$(grep -c '"event":"failed"' <<<"$mail_log" || true)
fallback=$(grep -c '"via":"fallback"' <<<"$mail_log" || true)
alert mail_failed "$([ "$failed" -gt 0 ] && echo 1 || echo 0)" "<b>Письма со входом не отправляются</b> ($failed за минуту). Читатели не могут войти." "Письма со входом снова отправляются"
alert mail_fallback "$([ "$fallback" -gt 0 ] && echo 1 || echo 0)" "<b>Письма уходят с запасного hello@tryboks.ru</b>: Resend отказал для tryboks.com" "Письма снова уходят с hello@tryboks.com"

# 5. Reading is being recorded: no reader event for 6 hours in the daytime means something broke.
hour=$(date +%H)
if [ "$tenth" = 1 ] && [ "$hour" -ge 11 ] && [ "$hour" -le 23 ]; then
  quiet=$(docker compose exec -T db psql -U postgres -h localhost -At -c \
    "set statement_timeout='10s'; select not exists (select 1 from recommendation_events where created_at > now() - interval '6 hours');" 2>/dev/null | tail -1)
  alert no_events "$([ "$quiet" = t ] && echo 1 || echo 0)" "<b>6 часов нет ни одного события чтения.</b> Либо никто не читает, либо сломалась запись статистики." "События чтения снова записываются"
fi

# 6. Certificates, once an hour.
if [ "$(date +%M)" = 00 ]; then
  for host in tryboks.com tryboks.ru; do
    end=$(echo | openssl s_client -connect 127.0.0.1:443 -servername "$host" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
    days=$(( ( $(date -d "$end" +%s 2>/dev/null || echo 0) - $(date +%s) ) / 86400 ))
    alert "cert_$host" "$([ "$days" -lt 14 ] && echo 1 || echo 0)" "<b>Сертификат $host истекает через $days дн.</b>" "Сертификат $host продлён ($days дн.)"
  done
fi

# 7. Every new account, as it is confirmed: a reader who signed in with an
# email code for the first time (guests are anonymous and not counted). The
# address is masked; the handle is what the team knows them by. The first run
# only sets the watermark, so nobody is announced twice or all at once.
# The watermark keeps microseconds: cut to whole seconds, the last reader's
# own timestamp stays later than it and they are announced every minute.
mark="$STATE/signups.since"
if [ ! -f "$mark" ]; then
  date -u +%Y-%m-%dT%H:%M:%SZ > "$mark"
else
  since=$(cat "$mark")
  rows=$(docker compose exec -T db psql -U postgres -h localhost -qAt -F $'\t' -v since="$since" 2>/dev/null <<'SQL'
set statement_timeout = '10s';
select to_char(u.email_confirmed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
       coalesce('@' || p.handle, '—'),
       regexp_replace(coalesce(u.email, ''), '^(.).*(@.*)$', '\1***\2'),
       (select count(*) from auth.users t
         where coalesce(t.is_anonymous, false) = false
           and t.email_confirmed_at >= date_trunc('day', now() at time zone 'Europe/Moscow') at time zone 'Europe/Moscow')
from auth.users u
left join public.user_profiles p on p.user_id = u.id
where coalesce(u.is_anonymous, false) = false
  and u.email_confirmed_at > :'since'::timestamptz
order by u.email_confirmed_at
limit 20;
SQL
)
  if [ -n "$rows" ]; then
    while IFS=$'\t' read -r at handle email today; do
      [ -n "$at" ] || continue
      notify "🎉 <b>Новый пользователь:</b> $handle ($email). Регистраций сегодня: $today"
      echo "$at" > "$mark"
    done <<<"$rows"
  fi
fi

# 8. Resend's daily ceiling; past it, nobody can sign in. Since 2026-12-03 the
# team pays for a plan with no daily cap (the free plan's was 100), so the
# alert guards a high mark: MAIL_DAILY_LIMIT, same as ops/digest.sh.
# Counted from the mailer's own log since midnight UTC (Resend's day), plus the
# letters (notification_sends). Each threshold is announced once a day.
MAIL_DAILY_LIMIT=${MAIL_DAILY_LIMIT:-5000}
if [ "$tenth" = 1 ]; then
day=$(date -u +%Y-%m-%d)
sent_today=$(docker compose logs mailer --since "${day}T00:00:00Z" 2>/dev/null | grep -c '"event":"sent"' || true)
letters_today=$(docker compose exec -T db psql -U postgres -h localhost -At -c "set statement_timeout='5s'; select public.boks_notification_sent_since('${day}T00:00:00Z');" 2>/dev/null | tail -1)
case "$letters_today" in ''|*[!0-9]*) letters_today=0 ;; esac
sent_today=$(( sent_today + letters_today ))
for percent in 60 80 95; do
  threshold=$(( MAIL_DAILY_LIMIT * percent / 100 ))
  flag="$STATE/mail_quota_${percent}.${day}"
  if [ "$sent_today" -ge "$threshold" ] && [ ! -f "$flag" ]; then
    touch "$flag"
    notify "🚨 <b>Отправлено $sent_today из $MAIL_DAILY_LIMIT писем за сутки</b> (Resend, сутки по UTC). У предела письма со входом перестанут уходить: проверьте тариф Resend."
  fi
done
# The plan's real ceiling is monthly: 50 000 letters (Resend Pro, from 2026-12-03).
MAIL_MONTHLY_LIMIT=${MAIL_MONTHLY_LIMIT:-50000}
month=$(date -u +%Y-%m-01)
auth_month=$(docker compose logs mailer --since "${month}T00:00:00Z" 2>/dev/null | grep -c '"event":"sent"' || true)
letters_month=$(docker compose exec -T db psql -U postgres -h localhost -At -c "set statement_timeout='5s'; select public.boks_notification_sent_since('${month}T00:00:00Z');" 2>/dev/null | tail -1)
case "$letters_month" in ''|*[!0-9]*) letters_month=0 ;; esac
sent_month=$(( auth_month + letters_month ))
for percent in 80 95; do
  flag="$STATE/mail_quota_month_${percent}.${month}"
  if [ "$sent_month" -ge $(( MAIL_MONTHLY_LIMIT * percent / 100 )) ] && [ ! -f "$flag" ]; then
    touch "$flag"
    notify "🚨 <b>Отправлено $sent_month из $MAIL_MONTHLY_LIMIT писем за месяц</b> (Resend). У предела письма со входом перестанут уходить."
  fi
done
fi
find "$STATE" -name 'mail_quota_*' -mtime +40 -delete 2>/dev/null || true

# 9. The Series worker's own trouble (scripts/series-worker.mts logs "series:
# ALERT ..."): ElevenLabs or Yandex out of money or blocked, or a build that
# broke on our side. The author is told the team already knows; this is how it
# does. Read since the last run (a watermark), at most 5 messages a minute.
mark="$STATE/series_alerts.since"
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
if [ -f "$mark" ]; then
  docker compose logs --no-log-prefix --since "$(cat "$mark")" --until "$now" series 2>/dev/null \
    | grep -F 'series: ALERT' | head -5 | while IFS= read -r line; do
      text=$(sed -e 's/^series: ALERT //' -e 's/&/\&amp;/g; s/</\&lt;/g; s/>/\&gt;/g' <<<"$line" | cut -c1-600)
      notify "🔴 <b>Boks Series:</b> $text"
    done
fi
echo "$now" > "$mark"

# 10. What people send us, as it arrives: every feedback note, every application
# from the page for authors, every work sent for review (ops/inbox.py).
python3 ops/inbox.py || true

