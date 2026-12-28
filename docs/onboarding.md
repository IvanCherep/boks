# The introduction to boks

A short tour for somebody new: three authors reading their own lines, then what
boks is: the feed, its authors, the events, the children's part that is coming,
and an account. The designers' v139 (2026-12-19); it replaced the first
introduction, which asked questions and lived in a frame under
`public/onboarding/`.

Getting access to the project as a developer is not here: ask the founder, and
see `docs/local-agent-infrastructure.md`.

## Who sees it

`lib/boks/onboarding/eligibility.ts`. **It never opens by itself.**

- **A guest** sees the winter banner «Знакомство с boks» at the top of the home
  page, above the premieres, and a compact card on the feed's cover. The whole
  card opens the tour. Whether the browser holds an account is looked up before
  the feed answers, so the banner stands before the shelf arrives and does not
  push it down.
- The banner stays after a skip. It goes when the guest finishes the tour,
  presses the cross (both invitations go, in this browser), or signs in.
- The record is `localStorage["boks-onboarding"]`, with `tour: 2`. Finishing the
  first introduction does not count: those guests see the banner too.
- **Anyone**, signed in or not, opens it again from Settings > «Знакомство с
  boks».

## The link to share: `/start`

`https://tryboks.com/start` (`app/start/page.tsx`) opens the tour at once, for
anyone, also for a browser that has finished it. It is for social networks:
whoever follows the link is in the tour from the first paint, with the home
page under it. The address stays `/start` while the tour is open, so a reload
or a copied address opens it again, and becomes `/` when it closes.

- In Telegram share `https://go.tryboks.com/start`: Telegram cannot reach our
  server, so only that address gets a preview there (`deploy/link-preview`).
- `utm_source`, `link` and a reader's code `s` are counted as on any page.
- The preview's picture is one for every language: the mosaic «Приглашаем
  почитать в boks». Since 2026-12-28 it is the designers' edition for Влад
  Маленко's publication (`public/voices/start-share-malenko.jpg`, 1200x800,
  the whole 3:2 picture, scaled from 2880x1920); the first one
  (`start-share.jpg`, 1200x630, cut from 2160x1440) stays for a way back. Its words follow the language the bot asks for,
  Russian when it names none. Networks keep a picture by its address: a new
  picture needs a new file name.

`/?welcome=1` opens it too; the mark leaves the address.

## Leaving it

Back on a phone closes the tour, as does Escape: it has a history entry of its
own (`introduction-tour.tsx`), and every exit steps off that entry first. A
guest who goes on without an account stays where they were; one who chooses to
sign up meets the account panel's own email flow in the tour's look
(`WelcomeMail`), then names themselves (`WelcomeProfile`). A signed-in reader's
last scene offers the feed instead.

## How it is built

- `components/boks/onboarding/lazy-tour.tsx` loads the scenes when they are
  needed: their scripts and `app/reader-voices.css` are on no other page. The
  invitation (`voice-invite.tsx`, `app/voice-invite.css`) is on every page.
- `components/boks/onboarding/tour/`: `reader-voices.tsx` is the film,
  `voice-guide.tsx` the scenes after it, `voice-join.tsx` the sign-up.
- The film asks for no video before the tap: AV1 where the browser plays it,
  H.264 otherwise. Silent mode shows the lines; a refused video shows its
  still picture. The reading music stops while the tour is open.
- `public/voices/` holds boks' own pictures and music. A changed file gets a
  new name: an open tab asks for the old one for two days.

## What belongs to living authors

The film, the portraits, the Series pictures and the lines on screen
(`tour.json`) are **not in this repository**. They sit in one folder of the
link-only store, named in `lib/boks/onboarding/tour-media.ts`
(`docs/link-only-pieces.md`). To change one: put the new file beside the old
under a new name, then release the code that asks for it.

Everybody named in `voice-authors.ts` has a published page. An author who
leaves boks leaves the tour as well: take them out of that list, and, for the
three who read, out of the film.

## The first introduction's answers

`reader_starting_preferences` (migration `20261121100000`) keeps what readers
answered before 2026-12-19, and the feed still uses it
(`lib/boks/onboarding/starting-preferences.ts`): a chosen classic lifts matching
boks 6 places, the preferred form 3, fading over the first 40 reading events.
Nobody is asked any more. A guest whose answers wait for an account still
carries them into it on signing in.

`public/onboarding/index.html` only sends tabs opened before the release to the
new tour. Delete it after 2026-12-22, with `framedBySelf`'s `/onboarding/`
(`lib/boks/security-headers.ts`).
