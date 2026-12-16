# Notification letters

What boks sends by email besides sign-in codes, who chooses, and how it is
sent. Decided with the founder on 2026-12-03 from six sample letters.

## Three kinds

| Letter | When | Switch (`notification_preferences`) | Default |
|---|---|---|---|
| Daily letter, author part | 11:00 Moscow, only with something new | `daily_author`: comments and likes on my boks | on |
| Daily letter, reader part | same letter | `daily_reader`: replies to my comments (the author's marked) and likes on them | on |
| Weekly digest | once a week, written by the team | `weekly` | on |
| Platform news | now and then, written by the team | `platform_news` | on |

An account that is both author and reader gets one daily letter with both
parts. A quiet day sends nothing. One's own actions never count; a reply
under one's own bok is told once, in the author part. Banned accounts neither
get letters nor appear in them. People are named by their profile's name
(an author's page name, or first and last name, the same rule as comments),
else by `@handle`.

The weekly digest and platform news have a template
(`lib/boks/notifications/newsletter-email.ts`) and their switches, but no
sender yet: the team sends them. Whether those two should be on by default
is open (advertising law asks for prior consent to promotional mail).

## Where people switch them

- You → Уведомления: all four (the author switch only for accounts with boks
  or an author page). A letter's «Настроить уведомления» opens it
  (`/?settings=notifications`).
- The Workshop (`/author/desk`): «Письма о моих боках», the author switch.
- Every letter's footer: one click off that kind, no sign-in
  (`/api/notifications/unsubscribe?t=<token>&k=<part>`). GET only asks; POST
  switches off (the button, and mail clients' own Unsubscribe through
  `List-Unsubscribe-Post`, RFC 8058), because mail scanners open every link.

## How the daily letter is sent

`deploy/ops/digest.sh`, from cron (`/etc/cron.d/boks-ops`, `0 11 * * *`):

1. budget = `MAIL_DAILY_LIMIT` (5000; Resend Pro since 2026-12-03: 50 000 a
   month, no daily cap) − 200 kept for sign-in codes − codes sent today
   (mailer log) − letters sent today (`notification_sends`), at most 2000;
2. `boks_notification_digest_batch(until, budget)` gathers, per person, what
   happened since their `daily_through` (at most three days back); authors
   first, then the most recent;
3. the batch goes on stdin into the mailer container, which holds the Resend
   key, running `/mailer/digest.mjs` (bundled by the release from
   `scripts/notifications/digest-job.mts`): words each letter
   (`lib/boks/notifications/digest.ts`, `digest-email.ts`) and sends it;
4. `boks_notification_digest_sent` moves each recipient's watermark and
   records the send. Whoever did not fit the budget, or whose send failed,
   gets the next day's letter with today's news in it.

`ops/digest.sh --dry` counts who would get a letter and sends nothing.
`ops/alerts.sh` adds the letters to the Resend quota alert. Links in letters
open the bok with its comments (`/b/<slug>?comments=1`).

Sample letters of every kind: `npx tsx scripts/notifications/samples.mts <dir>`
(add `--send <address>` with `RESEND_API_KEY` set, or run the bundle inside
the mailer container as on 2026-12-03).

## Big announcements

A launch worth a "wow" goes out in the dark showcase frame
(`lib/boks/notifications/showcase-email.ts`): gold on night, wide pictures
between real text. Each letter is one file in `scripts/notifications/letters/`
(the first: `reader-cabinet-2026-12.mts`). Its pictures show living authors,
so they are not in the public repository: they live in the link-only store,
`/opt/boks/link-only/site/mail/`, served at `/m/<file>` (`app/m/[file]/route.ts`),
named once and never replaced. `/?cabinet=me` opens the reader's own cabinet
(sign-in first for a guest).

Sending one to everyone: create missing `notification_preferences` rows (for
tokens), export `{userId,email,token,language}` JSON lines of accounts with
`platform_news` on (`language` = `user_profiles.ui_language`; a letter goes
only to people whose interface language it has a version in, the rest are
reported `skipped`), pipe them into `send-news.mjs <letter>` inside the mailer
container (`scripts/notifications/send-news.mts`, bundled, `docker compose cp`
in), then record the results in `notification_sends` (kind `platform_news`).
First run 2026-12-03: `reader-cabinet-2026-12`, 97 of 97 sent.

Pictures inside, not linked: Gmail and Apple Mail fetch linked pictures
through their own proxies abroad, which reach the server in Russia only now
and then (2026-12-16: two of eleven never loaded in Gmail). A letter can carry
them as inline attachments (`inline` in `resend.ts`, `<img src="cid:...">`);
`zebrae-promo-2026-12` does, reading the /m/ files from `LETTER_PICTURES`
(copy them into the mailer container). Sent 2026-12-16: 109 of 113 (4 with
an English interface skipped, the letter is Russian only).
