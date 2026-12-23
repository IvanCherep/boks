# Where boks Stands

The standing summary: what is live, what is not, and what is known to be open,
newest first. A new session reads this after `CONTEXT.md`. Updated 2026-12-23.

> **⚠️ Since 2026-11-07 production is our own server, not Cloudflare/Supabase Cloud.** Release only with
> `npm run deploy` (no downtime), migrations with `bash deploy/migrate.sh`, rollback with
> `bash deploy/release.sh --rollback`. Details and the rules: `AGENTS.md` (top) and `docs/hosting.md`.

For *why* a thing is the way it is, `docs/adr/` and the handovers are the
record. Test, check and migration counts are deliberately not kept here - they
go stale in a day; run the commands in `AGENTS.md` for current numbers.

---

## Live, every study switched off

**The author's page has the designers' new look (v157, 2026-12-23).** The first
screen of `/@handle` is a stage (`components/boks/author-stage/`,
`app/author-page.css`): velvet simulated as a hanging cloth, gathered by the
boks ribbon, opens on the black-and-white portrait. The reader draws it by the
ribbon or the cloth, with a finger, the mouse or the keys; closed by hand, it
stays closed. Without WebGL the same folds are drawn in Canvas 2D; with reduced
motion it stands open; without a photo it stays closed. The HTML from the server
already shows the closed curtain and the name in its place, so nothing jumps.
How a portrait sits is set per picture in `author-stage/framing.ts`; a new photo
takes the standard frame. Below: the boks as 3:5 covers with each Series'
length, or as a list. Share opens a dialog with the link's real preview and
three cards for a story or a post (`docs/story-kit.md`). The curtain around a
Series is the earlier cloth, kept apart: `components/boks/series-curtain/`,
`app/series-curtain.css`.
The opening waits (up to 0.9 s) for the WebGL cloth to be prepared, and the drawn
cloth takes over from the CSS one only at rest: compiled in mid-motion, it froze
the opening for up to half a second on a phone. A phone that falls behind draws
the moving cloth with fewer pixels (`author-stage/pace.ts`). A page in Russian
takes digits and punctuation from `app/author-marks.woff2` (20 KB), not from the
whole Latin file (120 KB).

**Dmitry Vodennikov's birthday on the home page (22 December 2026, one day).**
From 00:00 to 24:00 by Moscow time, for every reader, the home page opens with
a night sky, the author's portrait and his four works; the introduction and the
premieres follow. It comes and goes by the clock, without a release
(`components/boks/home/birthday.ts`), and steps aside if the shelf lacks one of
the works. The four are not repeated lower on that page; the feed, the
premieres page and the author's page are unchanged. Its address to share, with
its own picture, is `/s-dnem-rozhdenia-dmitry-vodennikov` (in Telegram through
`go.tryboks.com`); outside the day it opens the author's page, so keep it, with
`share.jpg`, when the rest goes. After the day the code can go: `birthday*`, `app/home-birthday.css`, `public/home/vodennikov/`.

**Recording mode is for everyone (2026-12-21).** `?recording=1` on a bok's
address opens its Series with no buttons over it, so an author or a reader can
film the screen; it was for admins only. A tap plays and pauses, and Back shows
while the piece is paused or over. `docs/reading-formats.md`, "Recording mode".

**The introduction has an address to share: `/start` (2026-12-19).** A link from
a social network opens the tour from the first paint, over the home page, for
anyone; closed, the address becomes `/`. In Telegram share
`go.tryboks.com/start`. The cookie notice now waits for the tour to close: it
used to count itself as seen under it. `docs/onboarding.md`.

**An author's page asks: listen or read (2026-12-19, release
20261219-020526-246a82a).** A Series card on an author's page, and in the
cabinet's preview of it, opens the home page's dialog
(`components/boks/home/work-choice.tsx`, one for every page); a text still
opens at once. Back returns to the page, Next goes on through that author's
Series instead of the whole shelf. A bok that does not load says so until the
message is closed, and "Try again" repeats the choice.

**A shared bok is on screen at once (2026-12-19, ADR 0021, release 20261219-011524-68547c8).** The bok comes
with the page's HTML instead of being asked for after the session, the feed and
the account: no loading screen on `/b/<slug>` and `/?bok=`. A guest who came by
a link is no longer met with the welcome sheet over that bok; it comes when they
move on, as it was meant to.

**Every address opens its own page at once (2026-12-19, ADR 0020, release 20261219-010303-f603a0a).** A link to
an author, a reader or a bok, and Back from an author's books, no longer pass
through "Opening…" and the home page or another bok: the route renders the
reader already opened on it. A bok chosen on a page waits on a loading screen
instead of showing the previous bok. «Вы» no longer flashes the sign-in screen,
and the author cabinet does not show the library before leading on to the
Workshop. Visits through shared links are counted as before.

**Hidden Series keep their picture (2026-12-19, release 20261219-002504-9288e69).**
The 32 poems whose synthetic-voice Series were hidden on 2026-12-03 showed a
letter instead of a cover in the feed, and their curtain loops opened on an
empty window: the registry named a hidden Series only by id. Migration
`20261219110000` adds `hiddenCovers` to `get_boks_series_registry`; such a bok
reads as a text with the Series' picture, and the curtain job remade its loop.

**Redesign QA round (2026-12-18, release 20261218-235444-547c02e).** A
second pass over every reader and author path after the v130 roll-out. Reader:
the phone wordmark (the seasonal hat no longer hides the «s»), the kit's tab
icons, badges in «Каждый день» keep their text on hover, «Подписки» shows faces
and names (migration `20261219100000`: `get_my_followed_authors` also returns
`name` and `photoVersion`, additive), Back from a bok returns to the author
page, a missing `/@handle` says so, `/r/` links keep their address, «‹ Главная»
on subpages, search in the kit's form, light gifts / welcome / profile sheets.
Author: terms cards no longer overlap, the guest header on cabinet pages,
billing asks a guest to sign in, «Как видят читатели» with books, resources and
an inert Follow, hints in an empty chat and an empty order. Full backup before
the migration: `/opt/boks/backups/full-20261218-235159-pre-redesign-qa`
(database part also in `~/boks-secrets/backups`).

**Reader kit v130, carried through (2026-12-19).** What the first three redesign
releases left behind now follows the designer's kit, on a phone and a computer:
Поиск has four large «Рекомендуем» posters a row; the four answers to «Что
осталось с вами?» are drawn once (`reader/aftertaste-icon.tsx`) and used by the
text's ending and every Series' finale; the menu, comments and other sheets
(`app/feed-v130.css`, `app/social-v44.css`); the reader's page `/r/<handle>`
with «Моя коллекция»; Подписки, Нравится, Письма, Цитаты, the calendar and
«Угадайте автора» under «Вы». **A reader is never shown a reward they do not
hold**: the database stops sending it (migration `20261219120000`), admins of
the team hold everything. A long one-word title shrinks to fit the cover
(`coverTitleWord`). An empty feed says «нет текстов на русском» only when that
is true. Waiting for assets and data from the design and the pass, so not built:
stickers in comments, avatar frames, name icons, curtains to choose from.
`public/design/box-*.webp` is unused since this release and stays only for tabs
opened before it: delete it after 2026-12-22.

**Author shelves' colour bands reach the page's edges (2026-12-17, release
20261217-162909-40b7c32).** In the dark theme the band under each author
shelf on Главная stopped at the content column: off-screen skipping
(`content-visibility`) sat on the shelf's item and clipped its painting.
The shelf inside the item is skipped now, so the band runs from the side
column (a phone's edge) to the window's edge.

**«Вы» in the new palette (2026-12-17, release 20261217-161618-e4358fb).**
From the reader kit v130 (`#you`), with nothing taken away. The page opens on
the reader's profile card (the author's cabinet strip under it for authors),
then Библиотека (Нравится, Цитаты, Подписки, История), Каждый день (the
calendar week, Письма, Угадайте автора, Подарки за задания), Настройки and Ещё.
Each setting opens a dialog: a bottom sheet on a phone, a card on a computer
(focus kept inside; Escape closes the dialog, then the screen, then You).
Where the old pieces went: handle, email, sign out and account deletion under
Настройки > Аккаунт; the activity list became Нравится (covers) and История
(Открытые and Комментарии, with search); saved lines are Цитаты; the author's
cabinet, admin and the introduction are under Ещё. On a computer You is a page
beside the side column, which stays usable and marks Вы (`navLive` on
HomeSurfaceView). Inside the account panel the older colour tokens map onto
the house ones (`app/you-v130.css`), so sign-in steps and the daily pages
follow light and dark; kit pictures in `public/you`; old You styles removed.
No migration.

**The introduction to boks, v139 (2026-12-19).** A tour of five scenes after a
film of three authors reading replaced the first introduction. Guests meet it as
a banner at the top of the home page and a card on the feed's cover; it never
opens by itself; Settings > «Знакомство с boks» replays it for anyone. Living
authors' film, portraits and lines are in the link-only store, not in git.
`docs/onboarding.md`. No migration.

**«Ресурсы» on the author page (2026-12-17, release 20261217-113209-3e5ea80).**
An author page whose визитка has links or materials shows «Ресурсы» beside
«Подписаться» and «Книги», a link to `/@handle/card`; `get_boks_author_page`
answers `card` (migration 20261218200000, the function only). Narrow phones
keep two buttons in one row; with three on a short phone the «к бокам» hint
gives way, and on tablets and phones held sideways it moves to the right edge.
The визитка's back arrow always leads to the author's page (release
20261217-114748-3a1e304): back in history only when the page before was
`/@handle`, otherwise to `/@handle` (it used to return to the materials page
or to whatever boks page came before).

**The author cabinet in its new frame (2026-12-17, release
20261217-014901-6d5678f).** From the designers' Author Desk kit
(2026-12-16). One frame around the cabinet: a side column on wide screens, a
bottom bar on phones, with Мастерская, Боки, Страница, Чат, Визитка, Книги,
Документы and the account menu (open my page, read boks, language, theme,
sign out). Боки: drafts and published boks with paging and search, a bok's
page with comments, recordings, the music line, the story kit (link, story
9:16, post 4:5) and its own thread with the editors. Чат (`/author/chat`):
messages about the page or about one bok; authors delete their own; a new
page photo goes to the editors as a message (JPEG, shown grayscale), which
Studio shows and the team bot announces. Страница: the address is checked
while typing; «Изменить порядок» kept. Книги link to the public book pages
and show the shop button's words. Документы keep the live СБП payment and the
receipt and weekly notes; the kit's sample receipt and example actions were
left out. Readers and guests never see the frame; `/author/chat` sends them to
`/author`. The cabinet's scripts and styles come from `app/author-client.tsx`
and load on /author pages only (reader pages' CSS did not grow). Migration
20261218100000 (additive: two nullable columns on author_space_messages,
new get_my_*/check_my_handle functions) with schema checks; the published
voice take can no longer be deleted.

**Визитка designs (2026-12-23).** The author chooses one of 26 looks for the
визитка in the cabinet: a strip on «Моя визитка», a gallery, a try-on on the
reader's page; the choice is kept with the page and the link picture follows
it. The rows of links and materials are dragged by a handle. `docs/author-card.md`.

**Визитка, the author's business card (2026-12-17, release
20261216-235826-22d46bb).** `/@handle/card`: the printed card on a dark stage,
the author's links, up to three chosen materials, «Все материалы автора»
(`/@handle/card/materials`, search, kind and year filters), «Читать на boks»
and «Скопировать ссылку». A link to the card previews as the card
(`/a/<handle>/card/card.jpg`, og:type profile). Authors edit it in the cabinet,
«Моя визитка» (`/author#card`, Workshop top link «Визитка», a strip in the
cabinet library): links, materials with covers, the star, order, «Вставить
список», delete with «Вернуть». Migration 20261217100000; `docs/author-card.md`.
Алексей Прохоров's card was filled the same night (5 links, 63 materials, 2 on
the card); every other author can fill their own. Next in the cabinet redesign:
photo through the editors, the rest of the cabinet.

**Reader redesign, phase 1: a home page (2026-12-16).** The designer's reader
v130 (Boks-Reader-Design-v130): `/` is now Главная, a page of shelves (the
boks2027 «Зебра Е» banner, premieres, the authors' shelves in the Studio order
with new authors at the bottom as they came, the classics' recordings with a
link to the /classics landing, the classics' portraits), and the feed moved to
`/feed` with every old feed address still opening it. Sections, in order:
Лента, Поиск, Главная, Вы (a bar at the bottom on a phone, a sidebar on a
computer that can be expanded and remembers it). New pages: `/search` (authors
with portraits and a search over boks, `search_boks` RPC, migration
20261216120000), `/premieres`, `/authors`, `/authors/classics` (the classics'
portraits, the «Классики» card in search). The feed, Series, author pages and
the cabinet are as before. ADR 0019 has the addresses and why. Phase 2 is the
author's визитка (`/@handle/card`), phase 3 the author cabinet. The same
evening: a theme button, light and dark in one tap (on a phone at the top of
Главная, on a computer in the side column above «Развернуть меню»); it sets the
same per-device choice as «Оформление» in You, which follows it.

**Book link previews move (2026-12-13).** A book's link preview plays the
boks curtain, the same 85 phases and timing as a bok's, over the book's own
card: ground, moire and bound cover behind, the author and title on top
(moved down clear of the tieback; the card's own ribbon left out, the curtain
brings one). The user chose it from seven prototypes (wave, ribbon flutter,
ribbon and full stop, gleam, opening book, curtain, parallax). The curtain job
makes it for every book on a public page (`get_boks_preview_books`) from two
960x504 layers the app draws (`/a/<handle>/books/<slug>/curtain/art.png`,
`text.png`), stores `link-only/curtain/books/<id>-<key>.mp4` and the page
offers it as og:video once it is there (`lib/boks/author-books/book-curtain.ts`).
The still card stays the link's picture. About 4 s of ffmpeg per book.

**Book previews fly (2026-12-14).** The designer's loop generator
(boks-book-loop-demo, "Представление · полёт") replaces the curtain where it
fits: the red stop after the title becomes the head of the yellow ribbon,
which flies behind the book and back while the title leaves into the stop.
Tried first as it came (Playwright + Chromium: reproducible, about 7 s a
book) and then with its motion modules unchanged on Skia, as the ribbon job
draws: the same picture (1.6/255 from Chrome), twice as fast, no browser on
the server. The app gives the job the plate, the words without the stop and
the letters' boxes from the card's own layout (`book-flight.ts`); the
`book-flight` job (`deploy/book-flight`) makes `link-only/flight/<id>-<key>.mp4`
and the book's `loop.mp4` prefers it. Books the motion does not fit (title
ending in ?, ! or …, three lines and more, a two-line author) keep the curtain.

**Lighter media (2026-12-13).** A phone audit found `/series` at 10 MB, 9.3 MB
of it images: the author rows added to the shelf after the 2026-12-03 image
pass drew full 720 px covers, eagerly. They now take the 540 px `.s` copy and
load lazily. Book covers are served in sizes (`&s=s` 540 px for the shelf,
`&s=m` 840 px for a book page, resized and re-encoded in pure JS,
`lib/boks/author-books/cover-sizes.ts`): the shelf of five went from 940 KB
to about 400 KB. The `/classics` comparison picture and Zebra E logo are WebP
(398 + 104 KB to 183 + 42 KB). Not done, for a decision: the author and book
pages download the full Source Serif 4 set (`standard`, about 425 KB, opsz
axis) on top of the light one; the light set draws large titles visibly
wider, so dropping it changes the look. The `/about` collage strips and the
`/author` landing pictures would be about 40% lighter re-encoded at q78
(lossy over lossy).

**Author's printed books (2026-12-12).** Any author with a public page can
list their published paper books in Cabinet → Книги (also linked from the
Workshop header): cover (required), title, «В продаже» or «Скоро в продаже»,
one shop link, description, the page's boks that are in the book, an optional
quote. With at least one book a «Книги» button stands beside Follow on the
author page; deleting the last book takes it away. Readers get
`/@handle/books` (a shelf of covers) and `/@handle/books/<slug>` (cover with
zoom, buy button labelled by the seller, description, quote, the book's boks);
both are server-rendered with their own link previews, and going back to the
author page does not replay the curtain. Between the shelf and its books the
reader stays in one document (`BooksBrowser`, `books-flight.ts`, the
handoff's motion): the cover flies, the screens dissolve, data is read ahead
on hover, touch or idle; Back and Forward replay it from memory. Its history
entries bypass the site router (browser History, popstate taken first). Shop links name their seller from
`book_sellers` (Zebra E first; Ozon, Wildberries, Litres and others ready);
`author_book_offers` is a list so a book can later carry several shops, boks's
own sale or promo codes without a new shape. Tables `author_books`,
`author_book_covers` (bytes in the database, served by `/books/<id>/cover?v=`),
`author_book_offers`, `author_book_works`; reached only through
`get_boks_author_books`, `get_boks_author_book`, `get_boks_book_cover` (public)
and `get_my_author_books`, `save_my_author_book`, `delete_my_author_book`,
`save_my_author_books_order` (owner or editor), migration 20261212200000.
Share on both pages opens a sheet with two links, for Russian networks
(tryboks.com) and international ones (go.tryboks.com), as on the author
page. A book previews with a card drawn from its cover as the designer's
preview kit draws it (boks-book-preview-kit v1.1, 2026-12-13), without the
kit's browser: `/a/<handle>/books/<slug>/card.jpg`,
`lib/boks/author-books/book-card.tsx`. The ground follows the kit's colour
rule (`card-ground.ts`), the words its layout (`card-type.ts`, computed from a
table of the face's widths), the moire, ribbon and Source Serif 4 400 are
prepared once from the kit (`scripts/images/book-card-assets.py`). Within
about 4/255 of the kit's own pictures. The ground, moire, book and ribbon are
painted straight into pixels (`card-raster.ts`, no blur anywhere); the image
renderer draws only the words on a transparent layer. On the server about
0.3-0.7 s per card (was 2-3.5 s), once per process and version, each step
logged as "Book card drawn"; about 120 KB. The shelf has no drawn
card: it previews with `author_spaces.books_share_card` (a picture made for
it, link-only store, set by the team; migration 20261213120000) or the
author page's own picture (`lib/boks/author-share-image.ts`). The card
renderer reads JPEG only, so covers are saved as JPEG (a WebP cover gives a
card without the picture). First filled for Алексей Прохоров (five books,
Zebra E links, covers re-saved as JPEG 2026-12-13). Code in
`components/boks/author-books/`, `components/boks/author-cabinet/books.tsx`,
`lib/boks/author-books/`.

**«Говорят поэты» landing at `/classics` (2026-12-12).** The designers' page
(archive `boks-poets-speak-v8-dev`, Sites version 8) about the seven archive
recordings of six classics: Yesenin's 1922 excerpt in two synced versions
(original and restored), the seven Series cards read live from the registry's
`classics` section (release snapshot as fallback), partner Zebra E. Code in
`app/classics/`, media in `public/classics/` (new versions get new file names).
The «Классики» heading on the Series shelf opens it («Говорят поэты: о записях»).

**Animated About collage (2026-12-10).** The Russian and English `/about`
pages end with a silent 70-second collage of authors and works that moves
from the lower left to the upper right. Phones render
the covers on a fixed-size canvas so the collage can keep moving as readers
zoom. Desktop uses CSS transforms. Reduced motion and data saving use a
still cover. The [page source and build](../deploy/about/README.md) reproduce
both hosted HTML files. The author covers live in the link-only store.

**Italics in a bok's text (2026-12-09).** Migration 20261209120000. An author's italics are kept in the text as `*слово*` (strict: tight to the words, one line; the catalogue's `* * *`, `К***` and footnote stars stay plain) and drawn as italics on the bok page, in previews, Studio and the author page; a Series word marked `italic: true` is drawn in Playfair's italic. Share text, titles, excerpts, teleprompters, cinema and cover prompts take the marks out, and so does the database (voice fingerprint, passage key, title from text, the letter's line), so marking a word keeps a recording current. Authors make italics with a «Курсив» button in every text field, by pasting from Word or Google Docs, or by uploading a .docx. First used for Анастасия Кузнецова's «Первая песня» 1-2. `docs/italics.md`.

**English everywhere a reader goes (2026-12-08).** Migration 20261208150000. An English interface no longer meets Russian outside the texts themselves: the sign-in email comes in the page's language (the site adds `ui=en|ru` to the redirect, `deploy/mailer/server.mjs` picks `supabase/templates/*.en.html`; no marker keeps Russian); the interface language is kept on the profile (`user_profiles.ui_language`, saved by `set_my_ui_language` on every signed-in page and on a change) and the daily letter, its footer and platform news are written in it (`send-news` skips people whose language a letter has no version in); the unsubscribe page and `/about` (English file `site/boks-about-en.html` in the link-only store) follow the request's language. Authors' names are shown in Latin letters in English (shelf, author page, search): the team's spelling from Studio (`author_spaces.name_latin`, field «Имя латиницей», carried by the Series registry as `latin`), else a transliteration (`lib/i18n/latin-name.ts`); Russian authors and the Russian interface never see it. In English the share sheets have one button with the international link (go.tryboks.com), and story stickers carry it too. Guess the author (Russian poems only) is not offered in English; the line of the day falls back to the interface language when no reading language is set; dates in English are US style. Still Russian for an English author: the offer and consents (a Russian-law contract) and ruble/SBP payment.

**The letter of the day (2026-12-05).** The daily letter is a page for the day, not one line: the envelope opens, the line rises out of it, and the page unfolds fold by fold - the line of the day, today's holiday (written by hand, `lib/boks/daily/holidays.ts`; Russian ones only on the Russian interface), a poet born or died on this date with a grayscale portrait and the years since (chosen from Wikidata by `scripts/almanac/choose_poets.py`, only poets no longer living, Russian tradition first on the Russian side; portraits only under PD, CC0, CC BY or CC BY-SA, credited), and what the authors the reader follows published that week (`get_letter_author_news`, migration 20261205100000). Static per-date files `public/almanac/days/` run to 2027-12-31: rebuild with `scripts/almanac/build.mts` before then (`scripts/almanac/README.md`). A line sent by link is still a single line.

**Notification letters (2026-12-03).** A daily letter at 11:00 Moscow, only with something new: to authors, the new comments and likes on their boks; to readers, replies to their comments (the author's marked) and likes on them; one letter for an account that is both. People named by their profile name, else @handle. Switches in You → Уведомления (also the weekly digest and platform news, which have a template but no sender yet) and in the Workshop; one-click unsubscribe in every footer. Sent within a daily budget that keeps a reserve for sign-in codes (Resend Pro since 2026-12-03: 50 000 a month, no daily cap); a day that does not fit carries over. Platform news «Кабинет читателя» sent to 97 accounts on 2026-12-03 (`scripts/notifications/send-news.mts`). Migration 20261203180000, `deploy/ops/digest.sh`, `docs/notifications.md`.

**The Series registry, the only list of Series (2026-12-01 to 2026-12-02).** Releases 20261201-220010-215a0cb, 20261201-231521-5b3948d, 20261202-015537-3003777; migrations 20261201200000, 20261202100000, 20261202120000. Every Series, about 108 at the time, is one row in `public.series`, in one of five states: draft, link, published, hidden or withdrawn. A row comes from a page work by trigger, or is added by hand for classics. No code lists Series any more. Each manifest carries `formatVersion`; one without it is read as version 1. Studio → All Series hides or shows any Series at once, and orders the shelf's sections (`series_shelf_sections`). Each release bundles a registry snapshot and refuses to build without it. Readers saw no change: 1 172 golden frames were equal before and after, and the prod shelf was identical. Next, not started: immutable revisions (`series/<id>/r<n>/`), then S3 and CDN. How an agent makes a new Series: `docs/agents/new-series.md`; why: `docs/series-registry.md`.

**Find an author (2026-11-24, live: release 20261124-211942-8aae3f8, migration 20261125100000 applied).** A magnifier at the top left of the cover and of the Series shelf (it replaced the Settings button; Settings now live in You, which opens on its home with activity below: `you-settings.tsx` `below`, `user-auth-panel.tsx`) opens «Найти автора»: one field, only authors with their own public page and a published bok (the classics are left out for now), page photo + name + arrow, a tap opens the author page with Follow; Back returns to the same list. Answer from a reader: "where is your page? I couldn't find it to follow you". Server: migration 20261125100000, `search_boks_authors(query, limit)` (security definer, anon + authenticated, ≤30 rows, published author pages with a published bok only, Latin spelling and @handle match; `boks_author_search_key`/`_text` helpers not in the Data API). Client: `components/boks/author-search/` (controller ported from the 2026-11-24 handoff, its tests in vitest), `app/author-search.css`, reader guards (`searchOpen` in `readerOverlayOpen`, `readerInteractionBlocked`, the foreground clock). Seen in a desktop browser (1568 px and 500 px windows, light and dark, keyboard: Escape closes one panel, focus back on the magnifier). Not yet seen: a physical iPhone/Android (keyboard over the sheet), VoiceOver, a real 320 px screen.

**Payment details for any recipient (2026-11-24).** Release 20261124-145229-aeb4d33, migration 20261124170000: recipient kind (person, self-employed, sole trader, company), recipient KPP, bank INN and KPP; the QR code always carries the bank details with the sum and the contract's purpose, the bank's СБП link is a button of its own, every detail can be copied. The team's details were entered in the database directly (never in the repository); Studio › Авторы › Договоры авторов › Реквизиты для оплаты changes them.

**Paid authors' way in, live (2026-11-24).** Release 20261124-143627-bcc0276, migrations 20261123100000, 20261123180000, 20261123190000, 20261124120000–20261124160000 (applied with `--include-all`: three are dated before 20261124090000, which was already applied; rehearsed first on a restored copy on the server, data identical before and after). The online contract with QR payment and «Оплата получена» in Studio; «Тексты для кабинета» (team texts and recordings become the author's drafts); our authors vs paid (`author_spaces.billing`, payment and 30 a year only for paid); the Workshop is the author's home with «Как откроется ваша страница» and opens the page with all ready Series; «Договор и оплаты» (`/author/billing`, `author_payments`); one @name for account and page with a live check in Studio; Studio › Авторы opens on «Ведение авторов»; every page that opens goes onto the Series shelf after the last author. Team runbook: `docs/author-runbook.md`. A full database dump taken before: `/opt/boks/backups/pre-author-offer-20261124-143442.dump` on the server (the server has no scheduled backups).

**About the project and the hardened author documents (2026-11-24).** `/about` introduced the team's HTML page «О проекте» (`app/about/route.ts`) and replaced the PDF. The letter to authors links the page. Release 20261123-214413-1d4ff09. The author offer and consent to processing are in force in edition 2026-11-24 (migration 20261124090000, no release needed, the pages read the stored edition): refunds after accepted Series limited to the unexpired support share (14.4.6), corrections bounded (3.7, 3.7.1, 3.9), one review at a time (3.5), a licence to analyse texts and recordings and train Boks AI on them, a synthetic copy of the author's voice still forbidden (7.2.7, 7.2.8, 7.6), readers share fragments (7.2.9), no promise about features (10.1, 10.5, 19.1). Consent to distribution stays at 2026-11-23.

**For social media on My page (2026-11-23).** An author with an open page gets a section "For social media" (Для соцсетей) and the same button on every published work: pictures for stories (1080x1920) and posts (1080x1350) in the curtain look, drawn in the author's browser from the page's own covers, Series frames, text and photo. Styles: Poster, Frame (a Series picture with the lines it reads), Lines (chosen by the author), Page. On a phone "Share to a story" copies the work's tryboks.com link for the link sticker and opens the share sheet with the picture; a computer saves it. No server work, nothing stored, nothing per author. Studio -> Authors shows the same for any open page, so the team sees what an author gets (`docs/story-kit.md`). Not yet seen: what Instagram, VK and Telegram offer in a real phone's share menu.

**The page arrives in the reader's language; a cookie notice (2026-11-20).** The server renders the interface in the request's language (the reader's choice from the `boks-ui-language` cookie, else `Accept-Language`), so a reloaded tab no longer flashes English (ADR 0015, amended). A one-time cookie notice (`components/boks/cookie-notice.tsx`), and the privacy policy names the two cookies.

**Publishing from My page for verified authors (2026-11-20).** A verified author (`author_spaces.verified`: pages the team made, Series shelf pages, Boks Series grants; switched in Studio → Authors) publishes a new bok from My page with no review. My page is their cabinet home. A cover is required: two drawn from the text by Yandex in the house look (the covers worker runs in the `series` process), their own uploaded, or the editors choose it. In that last case the piece waits in Moderation marked "Needs a cover", and a database trigger refuses to publish it without one. Drafts sit in the same list. Covers live in `bok_covers` and reach the feed, the author page, the link card and the curtain loop. The team conversation is behind "Requests and ideas". Migration 20261120100000 (`docs/author-publishing.md`).

**The designers' page for authors (2026-11-18).** `/author` for a guest or an
account without a cabinet shows version 22 of the designers' page
(`public/author-landing/`, imported by `scripts/author-landing/import.mjs`) in a
frame that starts with the page's HTML; applications still go through
`submit_author_application`; Прохоров's files come from link-only
(`docs/author-applications.md`, "The page").

**Series recorder, the page for authors, team notifications (2026-11-16).**
Studio -> Series recorder: a poem read through a full-screen teleprompter (or
an uploaded recording), pictures uploaded or drawn by Yandex in the house
look, a Series built by the `series` worker (ElevenLabs alignment) into a
link-only piece, one rebuild, a curtain preview, a word to the team on every
step (`docs/series-recorder.md`). Authors the team grants Boks Series in
Studio -> Authors get it in their cabinet (`/author#series`) and publish the
result straight onto their page, no review; nobody is granted any at release.
An account with nothing published sees, at `/author`, the page for authors:
why boks, three offers, an application and a question (`docs/author-applications.md`);
applications are worked in Studio -> Authors -> «Заявки» as a small CRM: stage, «Что уточнить», a journal (`docs/author-applications.md`, "Working an application"; 20261125090000). My page's order view shows the
reader's page beside the list, live, for every author. Feedback notes,
applications and works sent for review go to the team's Telegram
(`deploy/ops/inbox.py`). Migrations 20261117140000-180000. Open: whether the
server in Moscow reaches ElevenLabs directly.

**Line of the day, Guess the author, the day card, a guest's way in (2026-11-15).**
Selecting words of a bok offers Share with the world (random readers get the
line in tomorrow's letter), Send a line (a link `/b/<bok>?line=<code>` that
opens as a letter from the sender) and Save for myself. Each account opens one
letter a day; the first bok of its day shows a day card (the week, the letter,
Guess the author); You -> Settings: Received lines, Saved lines, Guess the
author, My days. Studio -> Guess the author plans the next seven days. Guests:
a welcome on the first bok, a reminder every two boks, an account after 10
(was 15). Migrations `20261117100000`-`120000` applied, release
`20261115-154243-86b7cb6`. Starting lines: 16 classics shared by the service
account `@lukomorye` (no email, cannot sign in), dated a day back so the first
letters carry them. See `docs/handover/2026-11-15-line-of-the-day-and-guess-the-author.md`.

**Terms and Privacy, one layout (2026-11-14).**
`/terms` and `/privacy` share `components/boks/legal/legal-layout.tsx`: way
back, an explicit RU / EN switch (`?lang=ru|en` opens an edition directly and
never changes the interface preference), the two documents as tabs, a first
screen with three highlights, and contents beside the text on a wide screen or
behind a button on a phone. Light theme follows the legal mock-up; dark is the
app's own. Privacy (effective 2026-11-14): main database in Moscow, guest
activity can be matched to an account signed in from the same browser, the
author's name and photo are public, browser clearing vs server deletion; the
mail provider and forwarding service are described by role, not by name. Terms
keep their 22 September effective date with a 14 November clarification
(sign-in by link and six-digit code, withdrawing a text in "Your boks",
reporting from the bok menu); every other section and the `#catalogue` and
`#author-content` anchors unchanged. Open: `currentBoksTermsVersion` is
`2026-09-11` while the page says 22 September - older than this pass. The
feedback form lost its "No account or email needed" line.

**Reader returns after sign-in and cancelled audio (2026-11-07).**
A guest who signs in by entering the email code from a conversation returns
to that bok and its focused composer. An intended reply keeps its recipient.
Back during reading-format loading returns to the opening surface and keeps
the Series card and scroll position. Late manifest and fullscreen responses
cannot reopen the player or leave the browser in fullscreen. Read text still
opens the bok. Deployed from `466db5d`, Worker
`c09489ab-fc84-45b8-8dad-288ea39bb5f7`. The linked migration history matches.
The published build passed both paths in mobile Chromium and WebKit with
intercepted auth and feed requests. Chromium also passed delayed fullscreen.

**New Year wordmark and two animated covers (2026-11-05).**
Every page load chooses one of five illustrated ornaments: fir, red bauble,
winter hat, snowman or a snow globe with a book. All wordmarks on the page
share the choice until reload; the text-reading header remains undecorated.
Only «Первый снег» and «Мальчик у Христа на ёлке» use the supplied animated
covers: silent eight-second loops, played only while the cover is visible
in the foreground and the reader is not blocked. Reduced motion and failed
playback keep matching stills. Those two static covers and share JPEGs are
updated too; other archive entries are not imported. New share links use
`v44-6`. Deployed from `24306cf`, Worker
`963f333b-1f4a-4bee-b465-97c0cf1bb106`. Chromium/WebKit phone and desktop,
live asset hashes, both PNG posters and CI pass. See
`docs/handover/2026-11-05-new-year-logo-and-animated-covers.md`.

**Authors manage their own texts (2026-11-04; deployed 2026-11-05).**
`/author` opens on **My texts**: status filter with counts,
search, readers/likes/comments per row, and per-text statistics (readers,
impressions, opened, read to the end, reading time, likes, comments, shares,
newest 50 comments). An author withdraws a text from review or from the feed,
returns it (published goes back without review), edits it (back to review), or
deletes it for good once withdrawn
(`20261104150000_boks_author_withdraws_own_work.sql`,
`docs/adr/0017-author-withdraws-own-work.md`). Verified on the local stack in
the browser. Both author migrations were applied before the 2026-11-05
Worker release; linked schema histories match and production RLS probes pass.

**Authors publish without a count limit (2026-11-04; deployed 2026-11-05).**
The 3-per-day limit is gone
(`20261104100000_boks_unlimited_author_submissions.sql`). `/author` has two
modes: Write a text, and Upload files - a queue of `.docx`/`.txt`/`.md` files
read in the browser, each with an editable title, length and state, splitting
of over-long texts into numbered parts, one rights statement per batch,
sequential sending with progress and Stop. The licence sentence and a link to
`/terms#author-content` sit beside every submit, in both languages. The same
text twice from one author is refused. History is paged with status counts,
filter and search. Verified on the local stack in the browser (Russian UI).
The author migrations were applied on 2026-11-05 with `--include-all`
because `20261104100000` sorts before the already-applied `20261104120000`;
the new cabinet calls `get_my_bok_submissions_page` and `get_my_bok_stats`. The admin
moderation queue still shows the newest 50 pending at a time.

**A1 measures liking after reading (2026-10-30).** The participant reads four
prose texts from two matched pairs, two whole works and two coherent excerpts,
in ABBA/BAAB order. The same liking question follows each text; optional
closure/context questions come after all four primary ratings. No next-reading
choice or whole/excerpt labels. Results compare each participant's share of
ratings 6-7, whole minus excerpt, with a +15 pp target and a positive paired
95% interval. Incomplete sets, prior familiarity and older instruments are
excluded and counted; raw answers stay. Studio's A1 gallery uses complete
375×667 screens and an exact, deliberately bounded episode from «Бирюк».
All study switches remain off. See `docs/studies.md` and
`docs/handover/2026-10-30-a1-post-reading-liking.md`.

**Andrey's study instruments and gallery (2026-10-30).** A1 offers two new
options with neutral format labels and asks closure only after the choice. A2 now measures a
reported choice plus ease 6-7 of 7, cards minus full texts, with refusals kept
and earlier instruments excluded without deleting their answers. The A1-A3
gallery uses 17 real catalogue works and their illustrations. Its admin-only
A3 demonstration runs the same ranker with and without a five-rating profile
on real vectors and counters; demonstration ratings are explicit and save
nothing. Study switches and materials are unchanged. Deployed on 30 October; no study was activated. See `docs/studies.md` and
`docs/handover/2026-10-30-andrey-study-forms.md`.


**CI installs the bundled CPU runtime (2026-10-29).** The ONNX installer now
skips its additional CUDA download in GitHub Actions. A NuGet timeout had
stopped dependency installation before checks began on the documentation-only
commit after the cover release. The CPU runtime is already in the npm package;
all dependency install scripts and validation gates remain enabled. See
`docs/testing.md`.

**Hold to inspect artwork; stable white cover branding (2026-10-29).** Holding
a free area of an illustrated cover hides its interface and shading until
release. Fast swipes and buttons retain their normal actions. Illustrated
cover wordmarks and controls always stay white. The upper browser edge is
black and the lower one follows the interface theme, independently of the
image or playback. Safari iPhone Simulator verifies both themes and immediate
switching; the browser host still controls its native UI. Deployed from
`336998a`, Worker `3c7e4147-b211-419e-91c0-110ef09c357f`; Chromium and WebKit
production checks pass. Details:
`docs/handover/2026-10-29-cover-inspection-and-browser-bars.md`.

**Softer cover fades and Poe's opening scene (2026-10-29).** The adaptive
heading shade now has longer eased transitions, reducing the visible stripe
on pale skies while keeping the same protection under the text. It resamples
after image decoding and font loading, fixing an initially unshaded WebKit
cover that otherwise needed a resize. A Dream
Within a Dream uses its original opening Series scene, the couple parting by
the sea, in the reader, shelf and share poster. Other covers are unchanged;
new share links use poster version `v44-5`. Checked on the deployed bundle in
Chromium and WebKit at phone, short-phone, landscape and desktop sizes.
Deployed from `837e410`, Worker
`1929a6ba-27d8-4385-ac59-9b8b9f25155a`. Release details:
`docs/handover/2026-10-29-cover-fades-and-dream.md`.

**Readable text on illustrated covers (2026-10-29).** Bright, detailed artwork
made the cream title, byline and summary hard to read. A local soft gradient
now follows the actual heading height, with strength estimated from the image
under its rendered lines. It samples only the current cover at thumbnail
resolution, recalculating on image load and resizing; no image data leaves the
device. Naturally dark areas can need no extra shade. Artwork files, crops,
wordmark contrast and reading measurements are unchanged. Tested with the two
reported covers and three readable controls at phone, short-phone, landscape
and desktop sizes in Chromium and WebKit, plus a white-background stress case.
Deployed from `5ad087d`, Worker
`37d900ee-3a08-4f35-8122-7540b8b0d081`. See
`docs/handover/2026-10-29-cover-text-contrast.md`.

**Illustrated catalogue covers, with Series preserved (2026-10-29).** All 223
published boks now have illustrations: 191 WebP covers from the supplied
archive were added by exact bok ID; the 32 existing Series covers, poster
JPEGs, reader crops and wordmark contrast were retained. The catalogue assets
live in `public/covers/`, with crop/contrast metadata in
`lib/boks/catalogue-artwork.ts`. Cover, menu, activity, next preview and both
share outputs use the shared resolver; illustrations alone do not add Play or
a place on the Series shelf. Unknown future boks retain typography.

Deployed from `0e0d122`, Worker version
`bad34ac9-3642-415e-b15b-31791abb5016`. Share links use poster version `v44-4`.
All published cover files were checked against their local hashes after
deployment; new and existing illustrated posters return 720×900 PNGs. The
current main's pending `20261029100000_boks_study_b2_music.sql` migration was
applied before release: Б2 was off, with empty materials and no participants
or responses, and remains off. Details and validation are in
`docs/handover/2026-10-29-catalogue-covers.md`.

**The whole app follows the interface language (2026-10-28).** On a Russian
interface, Studio («Админка» in Russian; every tab, with its own EN / RU switch sharing the reader's
stored preference), `/privacy`, `/terms` and the rest of the reader are Russian
(`docs/adr/0016-whole-app-follows-the-interface-language.md`). Data, exports,
event names and model prompts stay as they are. Deployed from `8176c4c`, Worker version `28de037e-223f-4289-aaa1-64df10b6fe44`; checked
in production Chrome tab by tab: only data (titles, names, user feedback,
mood tags) remains English.

**Fragment cutter in Studio, with a language model (2026-10-28).** Б3's cutter
is now a nine-stage pipeline (`docs/fragment-cutter.md`): structure, TextTiling,
transition markers, noisy-OR fusion, candidates spread by MMR, then Yandex
models marking scenes, moving edges, a checklist judge and a both-orders
pairwise tournament; a work may yield fewer fragments or none, with the reason.
Studio → Research → Cutter runs it in the browser on an uploaded or pasted
work; model calls go one at a time through `/api/admin/fragments/llm`
(admins only, `YANDEX_API_KEY` and `YANDEX_FOLDER_ID` as Worker secrets).
Deployed from `13b2641`, Worker version
`fe06aa9d-7999-4e75-8dca-0a8c109f0e47`, secrets set. Verified: live runs on
«Степь» and «Дуэль» from the CLI (5 fragments each, ~70 calls and ~150k
tokens a work), and in production Studio on the first two chapters of «Дуэль»
uploaded as a file (18 calls through the Worker, 2 fragments kept of 7, the
rest with reasons). The route refuses a missing token (401) and a non-admin
(403). Alice AI cannot do the pairwise stage
(always picks the second), so gpt-oss-120b does it by default.

**Studies match the presentation (2026-10-28).** Checked against the НИР3 team
presentation slide by slide. РГ2 is now within-participant - a feed session and
a catalogue session for everyone, random order, different texts - judged by
«Насколько вы довольны этим сеансом выбора и чтения?» 1–7 (paired, ≥ +0.5), the
same question now asked after А2's sessions too. А3 exists: a profile from the
first five boks a reader rates 1–5 in their feed, then ten new texts by other
authors in random order; the production ranker orders those ten offline with
and without the profile, compared by NDCG@5 (≥ +0.05). Б3 has its fragment
cutter (`docs/fragment-cutter.md`). А1's materials editor refuses pairs more
than 10% apart in length. Studio → Growth shows return on day 7 with its
denominator. Migrations `20261028100000_boks_studies_rg2_within_and_a3.sql` and
`20261028110000_boks_day_seven_return.sql` are applied to production
(2026-10-28, after `npm run verify:schema` passed with them); every study is
still off. Deployed the same day from `efd3751`, Worker version
`ecde98cf-6e3f-4ada-a1d6-ebfe32a4dd5a`; `/study/a3` and `/study/rg2` answer.
Not done: a participant run of РГ2 or А3 against a real stack. See `docs/studies.md`.

**Thesis studies (2026-10-26).** The tests behind РГ1, РГ2, А1, А2, Б1, Б2 and
Б3 of the НИР3 presentation (А3 is being replaced): participant pages at
`/study/<key>`, a Studio tab (Research → Studies) with one switch per study -
every study starts off - materials, previews, results and export, and a gallery
of every participant form for the presentation. Migration
`20261026100000_boks_studies.sql` is applied to production (2026-10-26, after
CI's `npm run verify:schema` passed with it); every study is off there. Deployed
the same day from `7618ae1`, Worker version
`d1f40efb-3869-4a2c-8ce4-5f8501315733`: `/study/<key>` answers on
`https://tryboks.com` and says the study is not running. Verified: the unit tests and CI's schema checks; Б1's gesture record and replay in a real
immersive poem in Chrome; every form rendered at phone size. Not done: a participant run
against production, and no study has materials yet.
See `docs/studies.md`.

## Live

**Friends of the team (2026-11-25, release 20261125-113119-0885dc5).** The way
in for an author of ours with no money was walked end to end on a local stack
(no account / existing account, texts and a recording from Studio, the
teleprompter, the author's own text, Series, the page opened with three). The
invitation now waits for a chosen tariff (it started on the paid one), and the
post date shows only under a contract. Steps: `docs/author-runbook.md`, «Наш автор».

**"Что почитать" (2026-11-16).** A button above Read on the main feed's
cover: mood (soft, puts matching boks first), form and author groups (strict,
in retrieval); Apply opens a different bok carried in by the yellow ribbon;
the request lives in the tab for 30 idle minutes and is recorded with every
feed served under it (`served_feed.reading_request`). Every published bok
(238) is labelled: mood by Claude subagents under rubric v1, author group per
byline; form comes from `reading_shape`. New boks are labelled within 15
minutes by the `facets` job (YandexGPT, after the embedder). Migrations
20261118120000, 20261118130000. `docs/reading-facets.md`.

**Visitor country is recorded again (2026-11-09).** From the move on
2026-11-07 until this fix, no visit had a country: Cloudflare used to supply
it, and nothing on our server did. Now `/api/geo` looks the address up in
DB-IP's country database on the server (`lib/boks/geoip.ts`,
`deploy/ops/geoip.sh`); the address is not kept. Visits of 2026-11-07..09
stay without a country - the addresses were never stored. `/privacy` says how
the country is worked out (the effective date is unchanged).

**Releases with no downtime (2026-11-08).** `npm run deploy` is now
`deploy/release.sh`: it checks, builds the Node server, uploads it to
`/opt/boks/releases/<id>` and switches the two app copies (`app-blue`,
`app-green`) one at a time behind Caddy (`deploy/ops/switch.sh`); a copy that
does not come up healthy puts both back on the previous release. Measured: 233
of 233 requests answered during a switch. Static files of the previous release
and of the last two days stay, so open tabs keep working; an older tab reloads
itself once (`lib/boks/stale-release.ts`). Migrations: `deploy/migrate.sh`.
The Cloudflare `wrangler deploy` script is gone; `docs/hosting.md` -> Deploy.

**The author page opens on a stage (2026-11-10, design v157 since 2026-12-23).**
See the entry of 2026-12-23 at the top of this section.

**Every bok link previews with the curtain (2026-11-10).** `/b/<id>` gives
messengers the approved curtain card: its cover behind the boks curtain, the
title and byline (`lib/boks/curtain.tsx`), a 1200x630 JPEG drawn by the app on
the first request, so a bok has it the moment it is published, with no work by
anyone. Beside it, as og:video, a 10 s loop of the curtain closing and opening
(`/b/<id>/loop.mp4`, 960x504, about 0.4-0.6 MB): every 15 minutes
`deploy/ops/curtain.sh` (cron in `/etc/cron.d/boks-ops`) runs a one-off
`curtain` container (`deploy/curtain`, Node and ffmpeg, compose profile
`jobs`) that makes the loop of each published bok that has none for its
current card, from the two layers the app draws (`/b/<id>/curtain/art.png`,
`text.png`) and the 85 shared phases (`public/share/curtain/`), into
`link-only/curtain/`; the app serves it after its publication check. A bok
without a loop yet previews with the poster alone. The job is gentle on purpose: at most 8 loops a run, one core, a pause between them, none started while the load is above 0.6 a core, and a stop between loops above 1.0 a core or while the overload page is on; the first run, all boks at once, put the site on its waiting page for some minutes (2026-11-10). Optional hand-set windows
on a cover: `curtainPosition` in `lib/boks/curtain.tsx`. Author cards with a
portrait are made offline (`scripts/curtain-preview.py`): Алексей Прохоров's
is his night portrait behind the curtain, with its loop (`shareLoop`).

**Embeddings are automatic (2026-11-08).** Every 15 minutes the server runs
`deploy/ops/embed.sh` (cron in `/etc/cron.d/boks-ops`): a one-off `embedder`
container (`deploy/embedder`, compose profile `jobs`) gives each published
bok without a vector its `multilingual-e5-small` one, the same model and input
as `scripts/embed-catalogue.mjs`. Every run, also an idle one, is a row in
`background_job_runs` (migration `20261108120000`), shown to admins in Studio
→ Content → Background jobs; a failure is reported once to Telegram.
`bge-m3` (Cloudflare Workers AI) was measured against it on the 229 published
boks the same day and lost on Russian (same-author gap 0.48 SD against 0.71,
nearest neighbour by the same author 16/94 against 25/94), so the model stays.
A Workers AI token for that test is in `~/boks-secrets/stack.env`.

**Алексей Прохоров, the first living poet (2026-11-08, pending deploy).** Six
poems - «коса», «у горы Мегиддо», «азбука веры», «из возвращения в побег»,
«память шва», «розы Сарагосы» - published with his permission as boks under
@boks (moved to his account once he has one) and as immersive poems in his
own recordings: no generated voice and no theme, his mix brought to −22.4
LUFS by gain, words placed by forced alignment. They have their own row on
the series shelf, "Алексей Прохоров · Читает автор", a collection with no
end date. Text, recordings and manifests are in storage, not here
(`docs/link-only-pieces.md`, "Published author-held pieces").

**Link-only pieces (2026-11-04).** A living author's work can be produced in
a boks format and shown only by its link, outside the catalogue and outside
this public repository: `/l/<token>`, files in the `link-only` storage bucket
(migration `20261104120000_boks_link_only_bucket.sql`), served same-origin by
`app/l/[token]/f/[file]/route.ts`. The first is Алексей Прохоров's «там где
скрипели качели», an immersive poem read by Alex Bell (−22.3 LUFS, theme
−13 dB under it) over his five pictures, with a rub-to-remember haze in the
third and a hold that warms the heart in the last. See
`docs/link-only-pieces.md`.

**A curated catalogue, a summary on every cover, a new feed every visit
(2026-10-20).** Three things readers said were wrong. (1) Too much filler:
every published bok was read by an editor pass and only works with real value
or a hook were kept - 223 of 545 (109 en, 114 ru). Every series piece and every
finished Tolstoy and Dostoevsky piece stayed; Dostoevsky's «Домовой», an
abandoned draft with editorial braces that breaks off mid-sentence, did not.
The other 343 are archived through the same columns `archive_bok` writes, each
with a reason starting "Catalogue curation 2026-10-20" - Content -> Deleted
restores any of them. About twenty canonical works (Tennyson's «Lady of
Shalott», «In Flanders Fields», Pushkin's «Я помню чудное мгновенье», Gray's
«Elegy», Keats's «To Autumn» …) were archived only because their *texts* are
damaged (truncated, imprint or a second poem spliced in); a clean re-import
brings them back. The decisions and reasons were not kept in the repo; the
archive reasons are the record. (2) A summary: `reels.summary`, migration
`20261020120000_boks_bok_summary.sql`, carried by `published_boks` and
`get_recommendation_candidates`, shown on the cover under the byline; all 223
have one, written in the text's language. (3) Repetition: `for_you`
(ranking.v3) served part-read boks back at the top as "resume" and ranked
everything deterministically, so the same pieces led every visit. Now every
bok the reader has never been shown comes before any shown one, and finished
ones last. And "read" was undercounted (labeling.v2): production skips
included a 126-word poem scrolled to the end in 8 s and a 250-word story in
12 s; reaching the end now counts above 15% of the 238-wpm estimate, a short
unscrollable piece at 30%, otherwise 60%. Compare finish rates across
`labeling_version`, never across the change.

**boks v44 reader and Studio (2026-10-18).** Deployed to `https://tryboks.com`
from source based on `62407cb`; the complete v44 source and assets are recorded
in the v44 Git commit dated 2026-10-19. Current Worker
version: `62481fa2-aa11-4d29-8be2-f76432333c4b`. Covers, text, shared finale,
Feed/Series/You, playback controls, account/social/poster export and the grouped
admin shell now use v44. Covers have a stable varied palette, corrected initial
placement, the accepted pumpkin wordmark and translucent bok menu. The author
cabinet keeps its own interface.

The latest polish fixes shared links (a per-bok portrait PNG, including artwork
and Cyrillic), the persistent desktop dock centred in the cover pane, the
active indicator on all three tabs (a shared centring rule, verified in the
production build on 2026-10-20), and the loading ornament (SVG instead of emoji).
Desktop omits Read because its text is already visible; mobile keeps it.
Settings opens Settings directly. Liked activity uses uniform rows; Read/Liked
display the existing action timestamp in local time, without a schema change.
Like/comment totals are visible to the right of their icons in the reading
toolbar and shared text/cinema/poem ending, including zero. Both use the same
existing aggregate and optimistic updates; comment likes also sit on the right.
Share images render at native 720px width, use a five-minute Worker cache and
recheck publication on every request; CDN/browser caching is disabled. The
Worker CPU cap is 3000ms to cover a cold image renderer (measured 607–818ms for
illustrated posters in the final release; 28ms for a render-cache hit).

The mobile follow-up uses one viewport for the cover and dock, including short
landscape screens. The outer viewport is absolute (with document scrolling
locked): Safari no longer caches the first cover tint of a fullscreen fixed
container. Both native bars update across cover changes and return to paper on
Read/Series/You. Home Screen uses the same cover surface, removing the pale
edge glow from the former fixed paper override. Illustrated covers now choose
pure white/black native bars opposite their authored dark/light wordmark;
typographic covers retain their palette colour. The Series hero is larger,
Play and language controls are aligned, and every preview shows its recording
duration in the interface language. Verified in iOS26.3 Simulator and responsive
Chromium; physical Arc/iPhone verification
remains open. Arc owns the status-bar area outside its WebView: artwork behind
the clock cannot be forced by the website (details in the v44 handover).

Foreground reading excludes cover, ending, overlays and inactive playback;
aftertaste is editable until its single attributed event is flushed. A Series
finale opens the next available piece in the shelf order captured at entry.
The shelf still defaults to all languages and has its own language filter;
interface language still follows the device until explicitly selected, with a
return-to-device option. The newer production poems, gestures, in-memory audio
seek fix, tracked links, guest touch/day metrics and analytics suppression for
dev/automated browsers were retained when integrating the design.

Forward migrations `20261017120000_boks_rights_review_pagination.sql` and
`20261017200000_boks_guest_reports.sql` are applied. Rights pages are bounded;
guest reports retain their documented exception to the Terms gate. Hosted Auth
config diff requires no changes, including OTP/templates; no config push was
performed. `read.tryboks.workers.dev` is the same Worker and redirects to the
canonical production domain, not a separate dev stand. Validation, the 110-state
coverage map and remaining physical-device QA are recorded in
`docs/handover/2026-10-17-design-v44-implementation.md`. The build-only dependency
audit exception is recorded in `docs/security.md`.

**Russian interface, and a series shelf in every language (2026-10-14).** The
interface is Russian when the device's first language is Russian and English
otherwise; the account panel (and the guest's compact settings) has *Interface
language*: System / English / Русский, kept on the device
(`docs/adr/0015-interface-language-follows-the-device.md`). Every reader and
author string lives in a `defineMessages` table (`lib/i18n/`), Russian plurals
included; a missing translation is a type error. In Russian a bok is "текст".
Left English on purpose: the admin console, the
server-rendered `/b/<id>` share page and metadata, and database messages not in
`lib/boks/errors.ts`'s table. The series shelf no longer follows the reader's
feed languages: it opens in the interface language (since 2026-11-08; every language before), with a language filter (icon next to
"About") that offers exactly the languages its pieces carry - an Italian or
Serbian piece brings its own option. Looked at in WebKit at iPhone 15 size in
ru-RU and en-US against the built app.

**Tests and the dev server no longer count as guests (2026-10-14).** Reader
events and journey steps are not written from a local host or an automated
browser (`navigator.webdriver`) - `lib/boks/analytics-gate.ts`. Checked in
WebKit: local and automated runs send nothing, a normal browser on the site
sends as before. A local build opts in with `boks-record-analytics` = "1".

**Guests, day by day and one day opened (2026-10-14).** The day table said
"17 guest devices, 0 finished" and nothing else. Each day now also has shown a
bok, touched, moved on, median reading time and countries; clicking a day
opens `get_guest_day` - every device that day, where it arrived from (landing,
referrer, tracked link, utm) and each bok it was shown with time, first touch
and how it ended (`components/boks/admin/guest-day.tsx`). It made one thing
plain at once: most "guests" on 13-14 October were the dev server and the
team's test runs - devices with no country. Migration `20261014150000`;
pushed. See `docs/admin-metrics.md` § Guests.

**Did guests touch a bok (2026-10-14).** The Guests tab's funnel went from
"arrived" to "finished" with only `start` - a 2.6-second timer - between, so a
day of visitors who finished nothing could not say whether anyone had even
tapped. A new reader event, `touch`, records the first tap, scroll, swipe or
key on each bok per session (`metadata.kind`), and the tab gains *Did they
touch it*: shown a bok, touched one, tapped, scrolled, swiped to another bok.
Swipes come from outcomes and reach back; taps and scrolls start today.
Migration `20261014120000` widens the event list and CHECK together and
replaces `get_guest_funnel`; pushed. On the 14 days before it: 103 guest
devices shown a bok, 3 had swiped to another. See `docs/admin-metrics.md` §
Guests.

**A Halloween collection on the series shelf (2026-10-19).** The shelf opens
with a dark band, *Halloween* / *Хэллоуин*: Poe, Dickinson and Hardy as
numbered cards, in that order, from 17 October to 2 November in the reader's
own calendar. While it is up the three are not repeated in the hero or All
series, so Byron leads the hero; Series next walks the band first. A collection
is data - `seriesCollections` in `series-catalogue.ts` - and needs two of its
pieces in the reader's languages to show.

**Three poems for Halloween (2026-10-19).** From
`boks_halloween_assets.zip`, pictures in numerical order, briefs in
`docs/poetry/<slug>/brief.md`. Added to the catalogue through the curated route
(`work/catalogue-2026-10-19/`): Poe's *Spirits of the Dead* (1829 text, bok
`0b94e076-…`), Dickinson's *One need not be a chamber to be haunted* (1891
text, `8ec69ff8-…`), Hardy's *The Shadow on the Stone* (`89cf5983-…`). Jerry
B., Sha and Julian read them; the chosen takes were word-perfect by STT,
silence inserted between lines, at stanzas and where a gesture needs room, all
at −22.5 LUFS; themes 13 dB under, zero words, Hardy's with a 6 dB dip at
1.9 kHz for the strings. On the shelf in that order, premiered the same day.
Three new WebGL gestures - `summon-spirits`, `clear-condensation`,
`turn-away` - and a warp ambience, `emerge-shadow`; two 2D ambiences,
`falling-leaves` and `candle-glow`; a warp gesture and a 2D ambience can now
share a scene. Looked at in WebKit at iPhone 15 size against the built app,
with every non-GET request blocked. Not done: the publication dates were not
re-spread after the insert (the bulk update was not run); the three are
embedded. Spatial audio in the Dickinson brief is not implemented.

**Byron's *Napoleon's Farewell* (2026-10-14).** From
`byron_napoleons_farewell_boks.zip`, pictures in numerical order, brief in
`docs/poetry/napoleons-farewell/brief.md`. Added to the catalogue (bok
`abbf65a4-b64b-4d8d-aa92-2f3aee583b5a`, `work/catalogue-2026-10-14b/`, the
1904 Coleridge/Prothero text) and embedded. Julian reads it; both takes were
word-perfect by STT, the first ships, with pauses between stanzas and at each
change of picture, at −22.57 LUFS; theme 13 dB under (gain 0.108), zero
words. A new hold, `recall-glory`: the vision painted into the clouds - the
coronation in the first picture, the eagle over Saint Helena in the last -
is storm grey at rest and comes back in gold while held. Looked at in WebKit
at iPhone 15 size against the built app; the checker now stubs the analytics
calls, since local runs write to the production tables.

**Four poems with gestures for the investor set (2026-10-14).** From
`boks_investor_poems.zip`, pictures in numerical order, briefs in
`docs/poetry/<slug>/brief.md`. Longfellow's *The Arrow and the Song* (bok
`45035e98-5bbf-4f3f-bb1b-f88f2bc02ac2`) and Dickinson's *There is no Frigate
like a Book* (bok `7cf8f28a-3d1a-49df-a4bb-b10a274e5347`, the 1896 *Poems:
Third Series* text, not the later dashed one) added to the catalogue
(`work/catalogue-2026-10-14/`, `CATALOGUE_MIN_CHARACTERS=150`) and embedded;
Whitman's *A Noiseless Patient Spider* (bok
`011660ae-2795-4b28-bd77-0404a4a2a8ba`) was in the catalogue and gained its
production; *Invictus* was already a poem and was redrawn on the new pictures
with its own recording and theme. Jerry B. reads the three men, Sha
Dickinson; new takes at −22.45 LUFS, silence inserted where a gesture needs
room (Dickinson's lines run together, so one cut is placed by hand in the
waveform between «book» and «To»); themes 13 dB under, zero words. New
gesture kinds - `fling`, `threads`, `shelter-flame`, `swipe` - and scene
`ambience` (rain, the returning song), all in `docs/reading-formats.md` §
Scene gestures, plus a `page-turn` transition. Looked at in WebKit at iPhone
15 size against the built app with real pointer gestures; frame rate not
measured. Reduced motion stops the rain and the returning song but leaves the
gestures as gestures, not taps.

**Two Australian poems with scene gestures (2026-10-13).** Christopher
Brennan's *Because She Would Ask Me Why I Loved Her* (bok
`e07795ca-f5ee-4472-8646-f9dc64736c91`) and Bernard O'Dowd's *Australia* (bok
`8e2ae832-c00c-43f0-ba4b-0acd5653df03`) were not in the catalogue and were
added by the curated route (`work/catalogue-2026-10-13/`; O'Dowd from
Wikisource, Brennan from PoemHunter - Brennan d. 1932, O'Dowd d. 1953 and the
sonnet published 1900), embedded, and produced as immersive poems from the
four Sydney and four Melbourne pictures in numerical order. Jerry B. reads
both (Australian authors: no British voice by rule), take 1 of 2 each, at
−22.4 LUFS; themes take 2 of 2, zero words in speech-to-text, 13 dB under.
New: **scene gestures** (`docs/reading-formats.md` § Scene gestures). On
Brennan's second picture, holding the screen draws the two reflections
together and stills the water, releasing restores the ripples; on O'Dowd's
second, moving sideways leans the landscape into Eden or into its industrial
counterpart and it returns to the ambiguous middle when released. O'Dowd
also gets `transitionStyle: "cinematic"`. Looked at in WebKit at iPhone 15
size against the built app (seeked by the bar: headless WebKit does not
decode the MP3s, for the shipped poems either); frame rate not measured.
No events record the gestures yet.

**Song of the Redwood-Tree, Part 1 on the series shelf; the British voice
brought up to level (2026-10-11).** Whitman's Part 1, bok
`dc5150c6-fb9b-417c-8b29-40d274103acc`, added by the curated route
(`work/catalogue-2026-10-11b/`, the 1882 text on Wikisource; the Whitman
Archive transcription the brief names is behind a bot wall) and produced as an
ordinary immersive poem from `docs/poetry/redwood-tree/`: Jerry B., take 2 of 2
(more silence, slower), 0.7 s more breath before «Farewell», 1.8 s after the
end, voice at −22 LUFS; theme take 3 of 3 at 16 dB under (0.111), as the brief
asks for a near-silent drone. The first theme shipped for minutes came back
249 s of 380 after a rate-limit retry; `shipped-poems.test.ts` now fails a
theme shorter than its voice. Not built: the hold-the-bark reveal, forest
ambience and its events. The Binsey Poplars and Grantchester readings had
shipped at −30 LUFS against the series' −22 and were raised to −22.9 and
−22.7 (gain and a peak limiter only; timings unchanged); the narration level is
now a step in `docs/reading-formats.md` § Adding a poem.

**The Old Vicarage, Grantchester on the series shelf (2026-10-11).** Rupert
Brooke's poem, bok `afa5a1ed-3019-455e-b550-475c9a498db3` (already in the
catalogue), produced as an ordinary immersive poem from the four pictures and
brief in `docs/poetry/grantchester/`. The complete poem, not selected passages;
the Berlin dateline is not read. Julian, take 1 of 2 (more silence); 0.7 s
inserted before «Stands the Church clock» and 1.8 s of silence after the last
line, as the brief asks - the untouched alignment is `alignment.raw.json`.
Theme take 1 of 2, 16 dB under the voice (gain 0.035) because the brief wants
an almost imperceptible bed; `shipped-poems.test.ts` now allows gains down to
0.03. Not built from the brief: the wipe-the-glass reveal, rain/river ambience
and its reveal events (the poetry format has no gestures), and the historical
note it suggests for the poem's dated lines («Temperamentvoll German Jews»).
The reading runs at ~142 wpm against the brief's 105-115; the model ignores
speed.

**Binsey Poplars on the series shelf (2026-10-11).** Hopkins's poem, bok
`99ee280f-faf5-4026-99fc-9cbec9d79a2a`, added to the catalogue by the curated
route (`work/catalogue-2026-10-11/`, text from the 1918 edition on Wikisource)
and produced as an ordinary immersive poem: four pictures, read by **Julian**,
the first British voice in `voices.ts` (British classics, male), theme take 1
of 2 at gain 0.092. The recording has 0.8 s of silence inserted before «All
felled» so the second picture holds longer than 3.5 s; the untouched alignment
is `docs/poetry/binsey-poplars/alignment.raw.json`. The touch-and-hold, ambience
and research events from the original brief (`docs/poetry/binsey-poplars/brief.md`)
are not built: the poetry format has no gestures, and adding one is a
scene-map field in the existing renderer, still to decide. The whole-table
re-spread of publication dates (`docs/catalogue-import.md` §4b step 3) was not
run; the new bok carries a synthetic date inside the 30-day window.

**Tracked links (2026-10-11).** For sending boks
to universities: the admin console's **Links** tab makes a link per place - a
label ("MSU, philology"), usually a bok, a code - as `/b/<id>?link=<code>` (or
`/?link=<code>`), and reports per link: visits, arriving devices, where they
came from, who opened and finished the bok, opened its production, read
another, came back, signed up, median minutes. Below it, the same outcomes per
landed bok for every shared-bok visit. Visits now also record the bok they
landed on (`landing_reel_id`) and the series shelf as a landing. Migration
`20261011100000_boks_tracked_links.sql` (replaces `record_boks_journey_event`
with two new trailing defaults; tabs already open keep working), RPCs
`create_tracked_link`, `set_tracked_link_archived`, `get_link_attribution`;
metric definitions in `docs/admin-metrics.md` § Links. Migration pushed to
production first, then the Worker deployed as version
`71c8e029-c9b8-4223-a8eb-3eacc3c318ee`; verified: every page 200, `POST
/api/feed` 401 without a token, `verify:supabase` all true, and the new
admin RPCs refuse a bare request with 42501.

**Recording text clears the Reels header (2026-10-08).** In immersive poems,
`?recording=true` (also `?recording=1`) places text zones at least 16% down
the frame. Zones already lower keep their position, and ordinary playback
keeps the original scene composition. Checked all 20 poem manifests in WebKit
and Chromium at three phone sizes and a desktop size.

**Recording mode for the formats (2026-10-05).** `?recording=1` on a reader
address opens cinema and immersive poems without close button, progress bar or
transport, for admins only, so a piece can be screen-recorded. Keys: Space,
arrows, Escape. See `docs/reading-formats.md` §5.

**A full audit, and the fixes from it (2026-10-05).** Code, schema and docs
were audited end to end and the defects fixed in one pass. Migrations
`20261005100000`-`20261005113000` were pushed to production first, then the
Worker was deployed as version `26765e2c-dfe6-42c9-8e8d-7eb5c971b844`.
Verified on production: `verify:supabase` all true against the new schema,
every page 200, `POST /api/feed` 401 without a token and a Worker-ranked,
non-degraded `ranking.v2` slate with one, an aftertaste event recorded while a
malformed event in the same batch was dropped alone, `boks_public_identity`
refused to a session, `boks_comments` still readable. One aftertaste row with
`metadata.agentCheck = true` is from that probe. What a reader or the founder
would notice:

- **Aftertaste was being dropped.** Since 1 October every aftertaste event was
  silently filtered out by the ingest function, which kept its own copy of the
  event-type list. Migration `20261005100000` makes one list
  (`boks_recommendation_event_types()`), and `checks.sql` asserts it equals the
  table's CHECK constraint. Nothing recorded before the fix can be recovered.
- **Ranking `ranking.v2`.** Every algorithm now reads the reader's server-side
  history for fatigue and novelty (challengers used to see only the browser's,
  so a second device ranked as a stranger); `for_you`'s exploration budget ages
  a piece against serving time, not its own creation time; a stored arm naming
  a strategy this build lacks is attributed to the one that actually ranked.
- **The D1 compatibility path is gone** (`docs/adr/0013-remove-d1-compatibility-path.md`).
  Production could never reach it - `wrangler.jsonc` has no D1 binding.
- **Schema hardening** (`20261005110000`, `…112000`, `…113000`). A bad event
  no longer aborts its batch; the arm an event or served feed is credited to
  comes from the reader's stored assignment, not the browser's claim; the
  candidate query has an hourly ceiling and its hot-path indexes; the lab,
  overview and guest funnel count per reader and per active experiment; the
  author quota's day is cut in UTC and `resetsAt` carries an offset. **A
  reader with any like, comment or follow could not delete their own account**
  - the cascade hit the suspended-account trigger and rolled the deletion back;
  fixed. A profile can no longer be inserted directly (bypassing reserved
  handles and terms), `boks_public_identity` no longer lists every account,
  and `is_boks_admin(uuid)` / `is_boks_user_blocked(uuid)` no longer answer a
  reader about someone else. Deliberately left: raw `reels`/`comments` SELECT
  for signed-in sessions, nullable `rank`, cascade deletion of experiment
  history with an account, tighter rules on `likes`/`views` writes.
- **Reader telemetry.** The first slate of a page load is ranked with the
  stored profile (it used to be ranked with an empty one); `rank` and `feedId`
  are the position and feed that actually served the bok; boks the reader chose
  (shared link, library, author page, series shelf) carry `metadata.entry`;
  time in a reading format carries `metadata.format`; the `exit` outcome is
  sent with keepalive; the event queue sends at most 50 per call and drops a
  permanently refused event instead of blocking every later batch; the
  reading clock no longer runs under the series shelf or in a background tab.
- **Reader UX.** An open poem blocks feed navigation; the 15-read guest wall
  also applies to reading formats; a failed first load no longer leaves a
  signed-in reader treated as a guest; storage that throws no longer blanks
  the reader. Menu, feedback, empty-feed and action-rail pieces moved out of
  `reader-feed.tsx` into `components/boks/reader/`.
- **Worker feed.** Config, candidates and catalogue count load in parallel
  with a 3 s per-call timeout; a 401 refreshes the session and retries
  instead of opening the breaker; the degraded path honours reading languages
  and keeps author spacing; no database error text reaches clients or
  `served_feed`.
- **Recommendation lab.** Effect, interval, p-value and power now all measure
  the same thing (difference in means) - they could disagree before; each rate
  has one definition (`lib/recsys/aggregate/metrics.ts`); crossed readers are
  excluded from arm totals; cohorts classify each reader once; readiness is
  readers per arm, per metric, editable in the experiment editor; the shared
  fatigue rule applies after a strategy's own rerank unless it declares
  `handlesFatigue`; `verify:divergence` ranks with the same candidate mapping
  production uses. The author quota trusts the server's `remaining`.
- **Documentation for agents:** a glossary (`CONTEXT.md`), numbered ADRs in
  `docs/adr/` (the old `docs/decisions/` merged in), a short `AGENTS.md` that
  `CLAUDE.md` imports, the module map in `docs/architecture.md`, GitHub Issues
  as the tracker (`docs/agents/`), and the research reports under
  `docs/research/`. `docs/ai-agent-guide.md` and
  `docs/future-updates-playbook.md` were folded in and removed.

**Two sections, feed and series (2026-10-04).** The reader has two tabs. The
feed (`/`) is unchanged and holds every boks. The series tab (`/series`) is
the shelf of pieces produced in the new formats - 20 today, 10 English and 10
Russian, 19 immersive poems and Tolstoy's «Лев и собачка» in the cinema
format. Every one of them is also in the feed, where a "boks series · listen
to the production" mark above the title and the clapperboard button open it,
for every reader, guest or signed in. The shelf filters by the reader's
reading languages, and reads opened from it carry `entry: "series"` in event
metadata so an algorithm comparison can leave them out. The interface is
English everywhere; pieces keep their own language. Production and the steps
to add a piece: `docs/reading-formats.md`.

**https://tryboks.com** — Cloudflare Worker `read`, attached as a custom domain
on 2026-09-17. The zone is registered through Cloudflare Registrar in the same
account, so no nameserver change was needed.

The security-audited build was deployed on 2026-09-26 as Worker version
`9b1546e9-e453-4858-adf5-b73445243aa0` and smoke-tested on the custom domain.

`https://read.tryboks.workers.dev` still runs the same Worker, but since
2026-09-22 **every page on it redirects (308) to the same path on
tryboks.com** (`proxy.ts`, rule in `lib/boks/canonical-host.ts`). Keeping it
reachable was a bug, not a courtesy: a sign-in link returns to the address it
was requested from, and a session lives in one address's storage, so a reader
who landed on the old host signed in there and stayed signed out on
tryboks.com. Found in the auth log - the link request for a real account came
from `read.tryboks.workers.dev`, the link went back there, the account never
appeared on tryboks.com. `/api/` and `/_next/` are left alone so a tab already
open on the old host keeps working. Production auth's `site_url` is
tryboks.com (checked in the dashboard; an older note here said otherwise), and
the redirect allow-list keeps the old host only for links already sent. Two
things to know about it:

- **`workers_dev` has to be declared in `wrangler.jsonc`.** Omitting it defaults
  it to false, and the first `wrangler triggers deploy` turned the workers.dev
  subdomain into a 404. Caught in the same minute; the flag is now explicit.
- **`www.tryboks.com` is deliberately not attached.** A second custom domain
  would serve the app from a second origin, and an origin is a separate browser
  storage bucket - sign in on one and the other still looks signed out. `www`
  belongs behind a zone-level redirect rule to the apex. Production backend is the Supabase project
`vcmrvnihbptostnzaean` (eu-west-2).

Migrations predating the two local v44 migrations listed above are applied to
production (since 2026-11-07 production is our own server: check with `bash deploy/migrate.sh`).
The production database includes the prior schema changes, which means **older client code will not work against it** —
`user_profiles.display_name` no longer exists, and code that reads it breaks.
Deploy from current source rather than rolling the Worker back on its own.

Deployed and working: the reader, the `for_you` ranker behind `/api/feed` with
served-feed provenance, author pages and follows, per-boks and per-author share
links, the lazy-loaded partial/full-screen comment sheet with one-level replies
and per-comment likes, handle-only identity, and the admin console.

**Security boundary audit (2026-09-26).** The review covered the 301-file,
roughly 74k-line expansion since the original baseline, the dependency tree,
public Worker routes, Auth configuration, every Data API grant, RLS/RPC
authority, Supabase Advisors, and production headers. Runtime dependencies were
updated and exact-version pinned; `npm audit` is now 0. Reader routes can no
longer choose an experiment arm, API JSON is stream-limited, internal database
errors do not reach clients, and the D1 compatibility endpoint can no longer
publish or impersonate a commenter. Production now sends CSP, HSTS, frame,
MIME, referrer, and permissions headers.

Migration `20260925160420` wraps high-volume feed/event RPCs with size, batch,
metadata, and hourly limits; requires terms for social/author writes; removes
bare-anon telemetry writes; closes browser first-admin claiming; and supplies
all missing foreign-key indexes. Auth now confirms email, disables manual
linking, and rejects leaked passwords. Verified with the unit tests, the schema
checks from a clean database, production RLS probes, Advisor review, build, and
live header/API checks. `docs/security.md` is the standing threat model and
records the intentional Advisor exceptions and remaining CAPTCHA/CSP work.

**Admin governance is database-backed end to end.** Content has separate
Published and Deleted views. Delete first archives a boks with an actor, time,
and reason; restore requires a confirmed rights record; permanent deletion is
available only from Deleted and requires the exact title. People can grant and
revoke admin access, suspend and restore accounts with a user-visible reason,
or permanently delete a non-admin account after typing its exact nickname.
The acting admin and the last active admin are protected. Account deletion
anonymises and archives authored boks, deletes personal and reaction data, and
leaves only a UUID tombstone so a stale JWT cannot write until it expires.

**One inspector for the whole console (2026-09-19).** Any boks in Moderation,
Rights or Content, and any account in People, opens in the same side sheet:
a boks view (text, review and hide history, rights, metrics, newest comments
and likers) and a person view (reading and authoring metrics, 30-day
activity, and the boks they wrote, liked, commented on and read, with a JSON
export). Links inside it walk between the two with Back. Reads are
`get_admin_bok` / `get_admin_person` (migration `20260919220000`), with metrics
defined exactly as the Content and People rows - `checks.sql` asserts equality.
Hide / restore / erase have one dialog, `admin/bok-lifecycle-dialog.tsx`.

**A blocked API host no longer looks like a broken app (2026-09-21).** A
reader in Russia reported a white screen without a VPN and a connection error
with one. The white screen was ours: the page is a "Loading" shell and the
first thing the client does is call `…supabase.co`, that call had **no
timeout**, so on a network that blocks the host the app sat on the word
"Loading" indefinitely. Now the boot is bounded at 8 s
(`lib/boks/network-errors.ts`, `withUnreachableTimeout`), a network failure is
told apart from every other error by what browsers actually say ("Failed to
fetch", "Load failed", "net::ERR_…", and our own marker), and the reader gets a
screen that says the page loaded, the connection after it did not, that another
network or a VPN usually fixes it, with **Try again** and the support address.
Verified by building against an unreachable host and watching it: 8 s, then the
screen.

**Guests: who they are and where they stop (2026-09-22).** The founder's
question was "we bring people and nobody registers - why?", and the reading
events could not answer it, because the moments that decide it are not reading
moments. Three are now recorded in `boks_journey_events` through
`record_boks_journey_event` (open to authenticated anonymous guests, silent on anything it does not
recognise): a **visit** once per session with its landing (home or a shared bok
link) and source (referrer host, utm tags), a **sign-up prompt** with its reason
(the 15-bok limit, like, comment, follow, the guest notice, the account button)
and a **link request** with the same reason. The `/b` page carries the referrer
and the utm tags across its redirect as `ref` and `from=share`, because a
redirect drops them; the reader captures them before it cleans the address bar,
and sends the visit only once the reader's identity has settled, so a
signed-in visit can never be counted as a guest's.

`get_guest_funnel` (admin-only) counts by **device**, not by person or by
anonymous user. The device id survives sign-up while the anonymous user is
abandoned, so a device with both an anonymous and a real account in its history
is a guest who converted - measured before building on it: all 492 reader
events carried a device id, and two devices already showed the conversion.
The console's **Guests** tab shows the funnel (arrived -> started reading ->
finished one -> finished three -> saw the sign-up -> asked for a link ->
created an account), names the step that loses the most, and breaks it down by
reads per guest, the limit, the wall each guest met, sources and day.

The first reading of it, on 14 days of production data: 26 guest devices, 24
started reading, **3 finished a single bok**, median guest reading time **24
seconds**, and nobody reached the 15-bok limit. Caveats it states itself:
finishing was only recorded correctly from 21 September, prompts and sources
only from 22 September, and the team's own testing is inside every number. But
the shape is already clear enough to act on: guests leave before any sign-up
wall is shown, so the wall is not what is losing them.

**Countries, and telling the team from strangers (2026-09-22).** Two
questions the Guests tab could not answer: where the audience is (which decides
the next reading languages), and which visitors are the team - two developers
in Serbia test daily, and at 1-5 real newcomers a day a developer's private
window looks exactly like a stranger.

The country comes from Cloudflare, which adds `CF-IPCountry` to every request
the Worker receives; `/api/geo` returns just the two-letter code (`XX` and Tor's
`T1` become nothing), the reader attaches it to the visit, and the IP address is
never read or stored. Verified before building on it: the probe answered `RS`.
Team devices are recognised automatically - any device ever used by an admin
account, over all time, including what it did as a guest before the admin
signed in - and by hand through `boks_team_devices` ("Mark this browser as the
team's" in the tab). What neither can see, a private window or a cleared
browser, is what hiding a country is for: click a country in the new "Where
they are" table and every number on the page leaves it out; the choice is
remembered per admin browser. `get_guest_funnel(days, include_team,
hide_countries)` excludes the team by default and applies both filters at the
source, so the funnel, the daily table and new accounts all agree.

On production right after the deploy: 3 team devices recognised automatically;
27 guest devices without the team, 28 with it, 26 with Serbia hidden. Devices
seen before today show as "unknown" - countries start now. Privacy states the
new field.

**Licences and terms, audited (2026-09-22).** Three findings, all fixed:

- **Only the font's licence was published.** Everything else boks ships to a
  browser is open source under MIT, ISC, BSD or Apache-2.0, and each of those
  asks that its notice travel with copies - which a minified bundle is.
  `scripts/build-third-party-notices.mjs` now writes
  `/licenses/third-party-notices.txt` from the real installed tree (183
  packages, nested copies included) plus the build tools compiled into the
  pages, linked from Settings -> About. It **refuses to run on a copyleft
  licence**, and it caught one on its first run: `sharp`'s libvips binary,
  LGPL-3.0, pulled in by `next`. It is never distributed - a Worker cannot load
  a native binary - so it is excluded with a reason, and the script greps
  `dist/` for it, so the exclusion stops working the day it is bundled.
- **Two authors may still be protected in Russia.** The 70-year rule plus the
  four-year wartime extension (Civil Code art. 1281(4)) protects Bunin until the
  end of 2027 and Teffi until the end of 2026. 21 texts hidden through
  `archive_bok` with the reason and restore date; 526 remain published. The
  other 65 Russian authors were checked against the extended rule and are clear.
- **The Terms said nothing about the catalogue, copyright complaints, feedback
  or liability.** They now cover where the texts come from and what "public
  domain" does not promise across borders, a notice-and-takedown procedure
  (hide on report, tell the publisher, remove if it holds, close repeat
  infringers), acceptable use including bulk copying, a free licence to use
  feedback, a minimum age of 16, an "as is" disclaimer and a limitation of
  liability to the extent the law allows, and how the Terms change. Privacy
  now lists feedback as data, says how recommendations are computed, how long
  things are kept, and the age rule. Governing law is deliberately absent: it
  depends on the legal entity that operates boks.

**Author taste now follows the writer, not the publisher (2026-09-21).**
`authorAffinity` was keyed on `authorUserId`, and this catalogue is 547 pieces
by 138 writers under one account - so there was one key for everything: the
likes of Chekhov, Blok and Grin landed in a single counter answering "does this
reader like @boks", identical for every candidate and therefore unable to order
anything. Measured on 200 live candidates: one distinct `authorUserId`, 97
distinct bylines. Author personalisation was dead while looking alive.

The profile and the ranker now share one identity, `authorIdentityKey` in
`reader-profile.ts`: the byline where there is one, the account behind it for an
author who publishes their own work. Following stays on the account, which is
right - a reader follows a publisher. Author spacing already used this rule, so
the slate is unchanged; the test that proves the fix fails against the old
keying, and a second test holds the spacing (one writer still cannot take three
slots in a row). Still keyed on the account and still therefore constant:
`authorTrust` and the cold-start priors, which would need a byline aggregation
in `get_recommendation_candidates` - a separate, optional step.

**A tab icon, and a shared bok that previews (2026-09-21).** Every icon and the
share cover are built from one master, `assets/brand/boks-logo.png`, by
`scripts/build-brand-assets.py` into `public/`: 16/32/48 PNGs, a 16/32/48
`.ico` for the browsers that still ask (Yandex Browser among them), 192 and
512 for the manifest, a flattened 180 for iOS, and `og-cover.png` at 1200x630.
The cover is built rather than cropped - the background is the logo's own
gradient taken from the strip above the wordmark, the tile sits on it whole -
because a centre crop of a three-row wordmark cuts it in half, and because
Telegram, WhatsApp and Slack give a wide image a large preview and a square one
a thumbnail. The old `favicon.svg` is unreferenced: a stacked wordmark is
unreadable at 16 px in any format.

**`/b/<id>` is server-rendered now, and that was the whole problem.** It used to
be a client-side redirect, so the HTML a messenger fetched carried no title, no
description and no image: the most shareable thing in the product, one short
poem, arrived as the bare word "boks". The route has `generateMetadata`, reads
the piece with the publishable key from `published_boks` (so a draft or a hidden
bok cannot reach a preview by construction), and returns `og:title` as
"Title — Author", `og:description` as the opening 200 characters run into one
line, `og:type: article` and the cover. Bounded at 2 s and swallowing every
failure - a preview is never worth a broken page - with a generic fallback for
an unknown id. A person still lands in the reader: the redirect moved into a
client child (gone since 2026-12-19, ADR 0020).

Verified on production with Telegram's user agent: "Незнакомка — Александр
Блок" with Blok's first lines, absolute image URLs, every asset 200, an unknown
id answering 200 with generic tags, and the shared link opening that exact bok
in the reader.

**The share button was damaging its own links (2026-09-22).** It handed the
system share sheet both a text ("Read "Конкурс" on boks") and the URL, and
Telegram joined them with no space - `/b/<id>Read "Конкурс" on boks` - then
linked everything up to the first space. The id arrived as `…cdfbd26Read`,
matched nothing, and the card was the bare word "boks": every link shared from
the button previewed as nothing, however good the preview behind it. Fixed on
both sides. The button sends the URL alone (the preview already carries the
title, the writer and the opening, so nothing is lost), and the copy fallback
copies the URL alone. And the server reads the id as the UUID a path segment
*starts with* (`sharedBokIdFrom`), so the links already sitting in chats
preview correctly and open the right bok; `og:url` stays the clean one.

**One caveat for whoever shares a link today:** Telegram caches a preview per
URL, so a link shared before this deploy keeps its empty card. Sending it to
`@WebpageBot` refreshes it.

**Poetry could not be finished, and that was measured (2026-09-21).** A reader
noticed that nothing was ever marked as read. Production agreed: in 24 hours,
**37 skips to 4 completes**, and the skips averaged **9 seconds of foreground
attention at 38% progress** - people reading, recorded as people leaving.

Two causes, both in the outcome rule. A bok that fits the screen has nothing to
scroll to, so its progress stays 0 however carefully it is read
(`reader-feed.tsx`, `updateStoryProgress`), which left only the strictest
branch - 70% of the expected time - and the expectation had a 20-second floor,
so a 30-word quatrain needed 14 seconds, about twice what reading it takes.

The fix keeps `progress` meaning what it meant, because the ranker pays for
prior progress and treats a part-read piece as one to resume: telling it every
short poem was read to the end would push flicked poems up the feed. Instead
the outcome now receives the fact it was missing - whether there was anything
to scroll (`inferReadOutcome(..., { scrollable })`) - and judges an
unscrollable piece on attention alone, which is the only evidence it has. The
floor drops 20 -> 12 seconds. A quatrain now counts as read after 5 seconds on
screen and is still a flick at 3. Scrollable pieces are judged exactly as
before, which a test asserts.

Left alone deliberately: the skips already recorded. They are a measurement,
wrong but real, and rewriting them would be worse than carrying them; they feed
`for_you`'s skip penalty and fade as new events arrive, and the taste vector
never read them (it is built from likes and completes).

**The blocking hypothesis was wrong, and two real defects took its place
(2026-09-21).** The reader was asked to open the API host directly and got
`{"message":"No API key found in request"}` - which is PostgREST answering
correctly. The host is reachable from his network, so nothing is blocked, and
the blank screen was a crash rather than a timeout. Two causes, both ours:

- **There was no error boundary anywhere in the app.** Any exception while the
  reader booted left the page blank - no message, no retry, nothing anybody
  could report. Added `components/boks/error-boundary.tsx` around the reader,
  the author console and the admin console: it says the app stopped rather than
  the network, offers a reload, and puts the error name, message and user agent
  behind a "What went wrong" disclosure so a crash that only happens on someone
  else's browser can be pasted into a message to support.
- **`crypto.randomUUID()` was called unguarded while booting**
  (`getBrowserId`, the reader's session id, the author console's). It needs a
  **secure context** and Chromium 92+, so it is missing over plain HTTP and in
  some proxying or in-app browsers - Yandex Browser's traffic-saving mode among
  them - and a throw there was a blank page. `lib/boks/browser-id.ts` falls back
  to `getRandomValues` and then to a timestamp; these ids are labels, not
  secrets. 5 tests, including "never throws, whatever the browser does".
- Also hardened: the Supabase auth store now tolerates a `localStorage` that
  throws (blocked site data, private windows, in-app browsers) by falling back
  to memory, rather than rejecting `getSession()` mid-boot.

**An operational note worth knowing before a launch day:** for a few seconds
after `npm run deploy`, a page load can be served HTML that references chunks
the edge has not received yet, and vinext then shows "This page couldn't load".
Seen once during this pass and gone on reload - all chunks answered 200 from
the server at the same moment. It also means some of what this reader saw today
may simply have been one of the eight deploys. Deploy when nobody is reading,
or expect one reload.

**Still open, and the actual fix for readers behind a block:** the browser
talks to `vcmrvnihbptostnzaean.supabase.co` directly for auth and every RPC, so
one blocked host takes the whole app down for that reader - `/api/feed` needs a
token, and the token comes from the blocked host. Either Supabase's Custom
Domain add-on ($10/month) on `api.tryboks.com`, or proxying the REST and auth
paths through our own Worker on the zone that already reaches them. Owner's
call; the second costs nothing but is ours to maintain.

**Readers can say what they think, without an account (2026-09-21).** A text
box, and nothing else: no mail client, no sign-up, no form to fill in. It
appears in two places - Settings -> **Send feedback**, open at any time, and a
sheet offered after the 3rd, 10th and 30th bok **actually read** (a `complete`
outcome, so foreground reading time, not boks that crossed the screen). Each
milestone is offered once; a reader whose count arrives already past one - a
second device, a cleared browser - is asked once about where they are rather
than walked through three prompts (`components/boks/feedback.ts`, 6 tests).

The point of the design is that it costs a reader nothing:
`submit_boks_feedback` accepts the anonymous Supabase session the reader already
has, so no permanent account is required; bare publishable-key calls without a
session are refused. The device visitor id still groups notes instead of a
name. Five notes an
hour per account or device, 2-4000 characters, and a suspended account is
refused. Nothing but an admin can read them: the table has row-level security
with no policies, and `get_boks_feedback` checks `is_boks_admin()` - a note may
be about another reader, or about whoever runs this. The inbox is the admin
console's **Feedback** tab, newest first, each note beside where it was written
and how many boks that reader had finished. `support@tryboks.com` stays
reachable but is deliberately quieter than the box: opening a mail client is
work, and work is how feedback stops arriving. Migration `20260921100000`; 8
assertions in `checks.sql` cover the guest path, the rate limit and the fact
that a reader can read nothing.

**The ranker has a semantic source, and the catalogue is new (2026-09-20).**
The full account, with the measurements behind every choice, is
`docs/handover/2026-09-20-embeddings-and-catalogue.md`. In short:

- `reels.embedding` is `vector(384)` (pgvector, HNSW cosine).
  `get_recommendation_candidates` returns `tasteSimilarity` (against the mean
  embedding of what the reader liked or finished) and `noveltyDistance`
  (against their last 24 reads), both computed in SQL because 200 candidates
  times 384 floats is half a megabyte per request. `for_you` scores a
  candidate's **standing within its set** (a z-score), never the raw cosine,
  and labels the top of that standing its long-declared `semantic` source.
- **The model is `multilingual-e5-small`, not Supabase's built-in
  `gte-small`.** Measured on this catalogue: `gte-small` scored same-author
  pairs 0.895 against 0.893 for different authors - no signal on Russian text,
  which is two thirds of the catalogue. The multilingual model's gap is 0.0065
  in a 0.018 spread, and its neighbours read correctly. `set_bok_embedding`
  refuses any other model, so the column can never hold two incomparable kinds
  of vector. Embedding runs through `scripts/embed-catalogue.mjs` (local ONNX,
  7 boks a second); the `embed` Edge Function stays deployed but is refused by
  that check until a multilingual model exists in a runtime we can call -
  Cloudflare Workers AI `bge-m3` is the intended next step.
- **547 curated public-domain boks** (348 Russian, 199 English, 138 authors;
  447 on 2026-09-20, +100 canon on 2026-09-21)
  replaced the 907 seeded ones, which were deleted with everything attached to
  them. Loading is `scripts/build-catalogue-sql.mjs` from JSONL under
  `work/catalogue-2026-09-20/`, idempotent on `import_key`. Publication dates
  are synthetic, spread over 30 days **and interleaved by language**: dated in
  file order, the newest half of every slate came out entirely English.
- **One arm.** `for_you` takes 100% of traffic, in the code default and in the
  `recommendation_experiments` row; `completion_first` is parked at 0. At 30
  readers a split answers nothing and costs half of them a worse feed.

**Both platforms are paid now, and what that changed (2026-09-20).**
Cloudflare **Workers Paid**: the 10 ms CPU cap is gone, and with it error 1102 -
177 requests were cut in the 24 h before the upgrade, none after. Supabase
**Pro** ($25/month, already paid): the plan alone did **not** resize the
database, which stayed on `NANO` (0.5 GB) - the instance that was swapping
520 MB and stalling. Switched to `MICRO`: 1 GB memory at the same
$0.01344/hour, **+$0.00 a month**, covered by Pro's included compute credits
(the dashboard marks it "Free Upgrade"). Confirmed in the database:
`effective_cache_size` 384 MB -> 768 MB, `shared_buffers` 224 MB -> 256 MB.
Pro also brings daily backups, which Free never had.

Three changes went with it, all about not needing a bigger instance:

- **A slate is 30 boks, not 80** (`readerSlateSize` in `reader-behavior.ts`).
  The whole slate ships with full texts, so 80 meant ~600 KB and most of the
  Worker's CPU per reader, of which a session reads a handful. Safe now that
  the feed appends the next slate five boks from the end. Measured after the
  deploy: Worker CPU **p50 22.9 ms -> 8.3 ms, p99 139 ms -> 29 ms**, feed
  response 136 KB on the wire.
- **The breaker cools down for 2 minutes, not 15.** It was sized for a cap
  that cut every request; a stalling database recovers in seconds, and 15
  minutes of browser ranking cost more than the fault.
- **`limits.cpu_ms: 1000` in `wrangler.jsonc`.** Paid bills CPU, so a runaway
  loop should fail on one request instead of becoming an invoice.

Still to do by hand in the dashboards, and neither costs anything: raise the
auth rate limits (below), and check the Resend plan's **daily** email cap
before inviting 100 people at once - Resend Free allows 100 a day, and one
invite wave plus the "send again" taps will reach it.

**Readers have an address to write to (2026-09-20).** `support@tryboks.com`
is received by **Cloudflare Email Routing** on the `tryboks.com` zone and
forwarded to the owner's inbox; the address is published on `/privacy`,
`/terms`, in Settings -> About, on the "Check your email" screen and under the
sign-in form (`lib/boks/contact.ts` holds the string once). Before this the
apex had no MX record at all, so every reply to a sign-in email bounced.

What is in DNS now: `MX` -> `route1/2/3.mx.cloudflare.net`, `TXT` ->
`v=spf1 include:_spf.mx.cloudflare.net ~all`, and Cloudflare's forwarding DKIM
at `cf2024-1._domainkey`. **This does not touch sending.** Resend signs with
`resend._domainkey.tryboks.com` and uses a custom return path on
`send.tryboks.com`, which carries its own SPF, so the apex SPF record is not
consulted for magic-link mail. The catch-all rule exists but stays disabled -
enabling it would collect spam as soon as the domain is crawled.

Two things follow from this and are not done: production auth mail is still
sent **from `hello@tryboks.com`**, which has no routing rule, so a reader who
replies to a sign-in email gets a bounce - either route `hello@` as well or
move the sender to `support@` in the Supabase dashboard (never with
`supabase config push`, it wipes the SMTP password). And replying *as*
`support@tryboks.com` needs Gmail's "Send mail as" over `smtp.resend.com`,
which needs a fresh Resend API key - the owner does that, no key goes in this
repo.

**Pre-launch QA for the first 100 readers (2026-09-19, Worker `066aad86`).**
Every reader, author and admin flow was walked and two code reviews were
verified; the full list with causes is
`docs/handover/2026-09-19-pre-launch-qa.md`. What changed for a reader: a
one-time hint on the first visit; Escape closes every sheet; reader messages
(Link copied, errors) appear as a short flash instead of nowhere; guest reads
count after 8 s on screen, not on arrival; the feed appends the next slate
five boks before the end instead of stopping at 80; like and share no longer
reload the feed; selecting text no longer turns the page; comment writers and
admins can delete a comment. For an author: the draft survives sign-up and
reloads, Revise edits the refused bok in place (`p_bok_id`), the title can be
left empty. For accounts: an old or cross-browser email link shows a plain
message and never signs anyone out; "Sign out of this device" is local; a
reader can delete their own account (Settings, nickname to confirm); `/privacy`
exists and Terms link to it. For admins: Approve requires confirmed rights,
restore returns a bok to the status it had before it was hidden. Migration
`20260919260000`.

**Dark theme, English-only interface, Escape closes Settings (2026-09-19).**
Settings -> Appearance offers System (default), Light and Dark; guests get the
same control at the foot of their sign-in panel. The choice is stored per
device (`localStorage` key `boks-theme`) and applied by an inline script in
`<head>` before first paint, which also follows the system and other tabs
(`components/boks/theme.ts`, tested against the app's own rule). The palette is
`:root[data-theme="dark"]` in `app/globals.css`; every colour the stylesheet
used to hard-code (glass surfaces, shadows, primary tints, status badges) is
now a token with a dark value, so new CSS should use tokens, never literals.
The last Russian UI string ("Лицензии") is gone. The settings panel closes on
Escape whenever it shows a close button.

**A boks is a title and a text; the title is optional (2026-09-19).** The
opening hook is retired: gone from the author form, the reader, the author
sheet, moderation and the inspector; the one stored hook was cleared, and a
trigger on `reels` keeps `hook` empty on every write path (the column stays so
views and RPCs that select it keep working). An empty title becomes the text's
first line with words on it - `boks_title_from_text` in the database (same
trigger), mirrored by `lib/boks/bok-title.ts` so the form shows the title the
author will get; shared vectors in its test and `checks.sql`. The catalogue
import follows the same rule and ignores `hook`/`teaser`/`summary`. The form's
"Story" field is now "Text". `submit_bok_for_review` keeps its signature
(`p_hook` accepted and ignored) so an old open tab still submits. Migration
`20260919240000`.

**Admins can hide a boks from the reader feed.** A fourth rail button, red,
after Share, drawn only for an admin; a warning dialog that requires a reason;
the boks leaves the feed for everyone and lands in Content → Deleted with who,
when and why - nothing is erased. The protection is the database, not the
button: `archive_bok` checks `is_boks_admin` (role read from `user_profiles`,
suspended and deleted accounts refused), `authenticated` has only SELECT on
`reels`, and `anon` cannot execute the function at all. `checks.sql` proves
guest, anonymous session, reader, the boks's own author, a suspended admin and
a direct table UPDATE/DELETE are all refused; production was probed the same
way. See `docs/handover/2026-09-19-admin-inspector-and-feed-hide.md`.

**A signed-in reader has one account library with Read, Liked, and Comments
views.** The RPC selects up to 120 recent ids from each activity and returns
their bounded union, searchable by title or byline and backed by the reader's
own reading events (since `20261116120000`; the `views` table before), `likes`,
and `comments` activity through `get_my_reader_library`. Opening an item inserts
that single boks at the reader's current place; the next gesture resumes the
recommendation slate, so the library cannot become a second selectable feed.
Guests never see these views. Production QA covered the owner account on
desktop and a 430 x 932 mobile viewport. It also found and fixed an old
magic-link draft that could replay a retired nickname choice and prevent all
account data from loading.

Catalogue import landed on top of that: an admin loads a folder of files into a
publisher account, each piece keeping its own byline. See
`docs/catalogue-import.md`. Measured at 500 boks in about a second, and
repeatable - a second run of the same files writes nothing.

Copyright followed: publishing requires the author to confirm they hold the
rights, with an optional admin-only note saying where they come from; every bok
carries a **⋯** menu a reader can report it from; an admin reads the reports
beside the author's claim and can withdraw a published piece. See
`docs/copyright.md`. Rights text and reports live in their own admin-only
tables, because `authenticated` can select `public.reels` directly.

**The catalogue is now real literature.** The 37 seeded demo boks are gone and
457 public-domain pieces by 24 authors - Dickinson, Chekhov, O. Henry, Saki,
Mansfield, Shakespeare's sonnets - are published under `@boks`, each with its
real author as the byline. Built from Project Gutenberg by checked-in scripts;
see `docs/public-domain-corpus.md`.

**The catalogue is bilingual: 906 pieces, 457 English and 449 Russian.** The
Russian half is 34 authors from Russian Wikisource - Krylov, Pushkin,
Lermontov, Tyutchev, Fet and Blok in verse, Chekhov, Averchenko, Kuprin and
Gorky in prose - published under `@boks` with the real author as the byline and
the real publication year (1786-1925) as the date. Gutenberg could not supply
it: its whole catalogue holds five Russian texts. The copyright bar is stricter
than the English one - author died before 1941, so the Russian wartime
extension cannot apply, never repressed and posthumously rehabilitated, and
every piece published before 1929, checked per piece. See
`docs/russian-corpus.md`.

It exposed two defects an English-only catalogue could not:

- **The fifteen-minute promise did not hold in Russian.** `minutes` was paced
  by words at an English word length; a Russian word is 6.06 characters against
  English's 5.44, so 115 of 449 pieces were understated, the worst by three
  minutes. `minutes` is now paced by characters, which makes the 20,000
  ceiling exactly fifteen minutes in any language and leaves the English
  estimate unchanged for 398 of 457 pieces.
- **The reader reflowed poems written in couplets.** Verse was decided block by
  block, so a stanza of two lines fell below the three-line minimum and the
  poem became two-line paragraphs. The whole body now votes once. Any poem in
  couplets broke this way in any language.

**Readers now choose their languages.** A reader is only offered boks in a
language they read. The default comes from the browser - `navigator.languages`
already distinguishes an English-only reader from a bilingual one - and the
account panel carries pills to change it, with the count of boks behind each
language. The filter lives in retrieval, not in the ranker: a piece in a
language you cannot read is not a weak recommendation, it is not one at all. A
reader whose filter empties their feed is told so and offered a one-tap way
back. See `docs/reading-languages.md`.

Shipping it turned up three defects worth remembering, each found by looking at
production rather than at the source:

- **The detector was testing for prose, not English.** It searched the raw text
  for `' the '` and required three such words; in verse almost every word sits
  against a line break or a comma, so all 437 prose pieces passed and all 20
  poems were left `und`. Normalising punctuation to spaces first, over a longer
  list of words that are not words in Spanish, Italian, French, German or Latin,
  now recognises all 457 with a clean gap to every control language.
- **`und` was treated as a yes**, so those twenty English poems were served to a
  reader who had asked for Russian only - breaking the one promise the feature
  makes. A reader who narrowed now sees only what they named; a reader who
  narrowed nothing still sees everything.
- **The nickname field was declared `name="username"` with
  `autoComplete="username"`.** Chrome filled the saved sign-in address in, the
  input normaliser stripped the `@` and the dot, and `ivanystal@gmail.com`
  became the plausible `ivanystalgmailcom` with Save lit up - one tap from
  renaming the account that publishes all 457 boks. A nickname is not a
  credential: autofill is off, and the button now names the handle it will save
  (`Save @boks_reader`) so a value the reader did not type cannot be saved
  without being read.

Real content had earlier broken three things that demo data had hidden, all now fixed:
**more than half the catalogue was unreachable** (retrieval took the newest 200
of 457, so 257 pieces could never be served to anyone); **tapping a writer's
name opened the publisher** rather than the writer; and **the reader reflowed
poems into paragraphs**. See the audit section below.


### Who the Data API may reach

Supabase wrote on 2026-09-24 that from **30 October** a new table in `public`
no longer receives automatic `anon`/`authenticated` grants; it asked that each
table be granted in the migration that creates it. Auditing for that turned up
something worse than a build problem.

**`boks_public_identity` was writable by anyone holding the publishable key** -
which is every browser that loads the app. The view is `select user_id, handle
from user_profiles`, simple enough that Postgres makes it updatable, and `anon`
held INSERT, UPDATE and DELETE on it by inheritance. A view without
`security_invoker` runs as its owner, so row-level security on `user_profiles`
never saw those writes. Probed against production before the fix: `PATCH
/rest/v1/boks_public_identity?user_id=eq.<id>` answered **200**, `DELETE`
answered **204**. They changed nothing only because the id passed did not
exist; a real one would have renamed or erased that reader's @handle.
`bok_rights` and `bok_reports` carried the same full grant for `anon`, where
the policies allow an admin to read and nothing else. Nothing in the source
asked for any of this - it arrived with Supabase's default on new objects, and
the RLS policies underneath read as if it had not.

`supabase/migrations/20260925100000_boks_data_api_grants.sql` revokes
everything `anon` and `authenticated` hold in `public` and grants back exactly
what the app uses: three objects readable by guests (`published_boks`,
`boks_comments`, `boks_public_identity`), eleven readable by a signed-in
reader, four written directly by the client (`likes`, `comment_likes`, `views`,
`user_profiles`), and the sequences. Everything else - feedback, journey
events, team devices, the reels table itself - is reached only through
security-definer functions, which run as their owner and need the caller to
hold nothing. `service_role` is untouched; it never leaves the Edge Function.

After applying it, the same probes answer **401 `permission denied for view
boks_public_identity`**, `bok_rights` for `anon` answers 401, and the reads the
app depends on still answer 200. Verified as a guest on tryboks.com afterwards:
a bok opens, and the network log shows `200 likes`, `201 views`, `200
rpc/get_boks_user_context`, `200 rpc/get_my_followed_authors`, `204
rpc/record_boks_journey_event`, `200 rpc/record_recommendation_events`, with
zero failed requests.

No `alter default privileges` is set, deliberately: restoring an automatic
grant would recreate the thing that caused this. **A new table or view that the
Data API should reach now grants explicitly, in the migration that creates
it** - and `scripts/local-supabase/checks.sql` asserts the whole surface, plus
two invariants that make the original defect unrepeatable: no view in `public`
grants a write to `anon` or `authenticated`, and `anon` can write nowhere in
`public` at all. A missing grant fails `npm run verify:schema` rather than
appearing as a 401 in somebody's browser.
---

## Preview lab (temporary, 2026-11-09)

To choose a link-preview format, `/p/<slug>` opens Алексей Прохоров's page under forty-three hidden addresses, each previewing with a different card: folk and strict bookmarks (600x1500), an animated bookmark GIF, bookmarks on a 1200x630 card, two squares, a 4:5 poster, a loud wide card, a 400x400 thumbnail, a poem GIF, the same as animated WebP, and an `og:video` MP4; a second series (`marka-*`) tries the boks mark as a switch, a yellow bar with a red knob that rhymes with the dot after the surname; a third (`svet-*`, 2026-11-10) moves to a light palette (white or yellow paper, a cut-out b/w portrait) and animates the mark as a finger swipe at three speeds, as GIF (first frame is the finished card) and as `og:video`. A fourth (`shtora*`) has the knob draw a red velvet curtain aside, as `og:video` with a still poster only (as a GIF it is over 1 MB). A fifth (`zanaves-*`) is the approved curtain from the 2026-11-10 handoff, made by the generator meant for every bok: the author and his six boks plus «полет сквозь сны» (no hand crop) and two other authors' pieces, each opening its bok in the reader.

**Curtain preview generator (2026-11-10, test stage).** `scripts/curtain-cards.mts` turns series pieces (title, author, cover, `coverFocus`, plus hand-set wide crops kept apart from the reader's) into descriptors; `scripts/curtain-preview.py` lays the shared curtain from `assets/curtain/` (one overlay, 85 phases, a 450 serif) over the cover and the title and writes a JPEG 1200x630 (90-200 KB) and an MP4 960x504, 10 s, 30 fps, silent (0.34-0.58 MB at CRF 26), about 3.5 s a card. Encoding runs in a job, never in a request. Not yet on `/b/<id>`: scaling means running it on publish, storing the pair by a key of id, text, art and template version, and pointing `/b/<id>` metadata at it behind the existing public guard. Listed with copy buttons in Studio → Links → Preview lab; never indexed. The cards hold his photo, so they sit in his link-only folder (`lab-*-share.*`). Variants: `lib/boks/preview-lab.ts`. Remove it, `app/p/` and `components/boks/admin/preview-lab.tsx` once a format is chosen.

## Not in production


| Thing | Why |
|---|---|
| Delivery to somebody other than the account owner | Applied on 2026-09-17: production `site_url` is `https://tryboks.com`, the redirect allow-list carries both origins with their `/**` forms, and the sender is `hello@tryboks.com` on a Resend-verified domain (`tryboks.com`, eu-west-1). What is **not** proven is delivery: the Resend log shows every email ever sent went from the `onboarding@resend.dev` sandbox to the account owner's own address and nowhere else. Until a magic link arrives in somebody else's inbox, "email works" stays an assumption. |
| Replies to `hello@` and DMARC on `tryboks.com` | Cloudflare Email Routing forwards `support@tryboks.com`, but `hello@` - the auth sender - has no rule, so a reply to a sign-in email bounces. No `_dmarc` record - not required, but Gmail and Yahoo treat a sender without one more harshly. Neither blocks sending. |
| The current reader redesign | Source Serif 4, reversible edge/gesture navigation, deliberate progress-ring boundary pulls, axis-matched transitions, the simplified reaction rail, and the in-app font license are implemented and deployed. |


### Author pages prepared in Studio (branch `author-workflow`, 2026-11-14, local only)

Migration `20261114100000_boks_author_spaces.sql` and its screens; not applied to production, not released.

- **Studio → Authors**: a page is prepared without an account (name, proposed @address, photo with crop, works), previewed at phone and desktop width in an iframe of `/author/preview`, and handed over with an invitation link (`/author#invite=<token>`, 14 days, only a SHA-256 kept, a new link revokes the old). An editorial page (a classic) attaches catalogue boks as Text or Series and is published from Studio with a rights basis and source.
- **Cabinet → My page**: the invited author signs in with the usual email code, accepts, previews the page and each version, asks for changes, orders the page (handle drag, ↑/↓) and publishes chosen works with the terms version recorded (`publish_my_author_space`, idempotent by request id, refused if a work's revision changed). An author who already has a page keeps name, photo, address, order, followers and boks; the prepared works join as drafts at the end.
- **Readers**: one order per page, applied in SQL before the limit; cards say Text or Series (badge and play mark); `/@pushkin`-style editorial pages can be followed and appear in You → Following (`get_my_followed_pages`, beside the unchanged `get_my_followed_authors`).
- **A Series for a new text, semi-manual** (2026-11-14): Studio attaches a link-only Series (`/l/<token>`, `docs/link-only-pieces.md`) to a new text (`studio_set_space_work_series`). The team and the author open it from the work; readers never receive the token. Attaching it is a new version the author looks at again. Publishing the text records `withSeries` in the publication; the Series is not live until the team registers the piece against the new bok (`poems.ts`, `series-catalogue.ts`, a deploy) and presses "Series зарегистрирована: выпустить", which turns the work's card into Series on the page.
- **The address is the author's to change** (2026-11-14): after accepting, a page's address is its owner's @name, changed from "Моя страница → Изменить адрес" or You → Settings; the page, works, followers and Series move with it. Earlier addresses are kept (`author_handle_moves`): `/@old` redirects to the page and previews as it, and no other account or Studio page can take them; the author may take one back. The link preview card belongs to the page (`author_spaces.share_card`, Studio → "Превью ссылки"), so it survives a rename; `author-portraits.ts` cards are still keyed by handle.
- **A prepared poet's Series, after she publishes** (2026-11-14): Series made for a page's new texts go live in three steps once the author has published them on production: register the pieces against the new bok ids (`poems.ts`, `series-catalogue.ts` with covers in `public/series/`, a poet's section on the shelf), release, then press "Series зарегистрирована: выпустить" in Studio. The registration is prepared outside the repository (tokens are keys to the author's files) and goes in only with production ids.
- **No link needed** (2026-11-14): an invitation is to an email; signed into `/author` with it, the author is offered the page (`get_my_author_invites`, accepted by invitation id; the address is the check, as with the link). The link stays as a convenience. "Кабинет автора" is an entry in You → Settings, with a badge while a page waits. The page also has a conversation (`author_space_messages`): the author's notes and the team's answers, unread counts on both sides, and an automatic "changes made" message when a work asked about is marked ready again. Link preview: a still card and an og:video per page (Studio), shown as messenger mock-ups in Studio and the cabinet.
- **Second step** (2026-11-15, `20261115100000`): a Series published by its author with the text plays from the author's page at once (cover and player from the link-only folder; the token reaches readers only after that publication); the feed and the Series shelf still take the code registration. The author hides a published work and puts it back from "My page". The owner sees their own photo in the cabinet while the page is closed. Studio shows each page's stage (waiting for the author, asked for changes, published…) and its history (invitation, acceptance, messages, publications).
- **One page, one row** (2026-11-16, `20261116100000`, not applied to production): `author_pages` is merged into `author_spaces` and dropped. An account's name and photo live on its space (created, published, on its first save if it has none), so Studio's edit of an owned page is what readers see and the preview shows the same name as the public page; photo versions carried over, so shared photo links stay valid. A work's `note` is now the author's latest message about it while changes are requested (the column is gone). Deleting an account unpublishes its page and clears its name and photo.
- **Feed data cleanup** (2026-11-16, `20261116120000`, not applied to production): `served_feed.profile_snapshot` is dropped (30 of the table's 38 MB, read by nothing); the arm a client claimed when its stored arm was credited instead is now `served_feed.claimed_algorithm_id`, and `record_served_feed` still accepts and ignores `profileSnapshot` from an older server. The `views` table is dropped: the account library's read time is the reader's latest impression, start or complete event, plus `reader_library_legacy_reads` (views the events never recorded, kept for the library only, never counted as impressions). `get_boks_user_context` no longer answers `views`; `get_boks_admin_snapshot` drops every view-based number and the stale `algorithms`/`algorithmMetrics`. Event metadata `genre`, `mood`, `catalogSize`, `unseenCount` are no longer written and are stripped from stored and incoming events. Dropped `likes_reel_id_idx`, `likes_user_id_idx`, `comments_user_created_idx` (covered). `boks_prune_old_data()` deletes job runs older than 90 days; not scheduled yet (the embedder already drops its own runs after 30 days). After applying: `vacuum full public.served_feed` (34.5 MB to 1.5 MB on the 2026-11-14 copy).
- **Content cleanup** (2026-11-16, `20261116110000`, not applied to production): dropped `reels.author_handle`, `reels.hook`, `user_profiles.preferred_genre/preferred_mood`, the `boks_comments` view and `reels_mood_genre_idx`; added `bok_reports(reel_id)` index. The views keep `hook` (always '') and `author_handle` (from the identity), RPCs keep their arguments (`p_hook` ignored) and answer keys, except `get_boks_user_context` no longer answers `preferredGenre`/`preferredMood` (no client read them). Removing a piece no longer overwrites its refusal reason (`review_note`); an archived piece shows its `archive_reason`. Status invariants (`archived_at` iff archived, `withdrawn_at` only on a withdrawn piece or one archived from withdrawn, known `*_from_status`) are CHECK constraints.
- **Still to do before real authors**: Series versions attach only to boks whose production is already registered in the app (`series-catalogue.ts`), so a closed Series is closed on the author page, not in the feed's Play; private runtime-served productions are the next step. The publication terms text is the current `/terms#author-content`; the agreed wording for invited authors is pending. Following an editorial page does not yet raise its boks in the feed.

---

## The recommendation system

The substance lives in three documents, in this order:

1. **`docs/research/recsys-system-report.md`** — the whole system described for an outside
   reader: signals, strategies, instrumentation, statistics, what was wrong and
   how it was fixed, and the measured state. Start here.
2. **`docs/research/recsys-research-implementation-plan.md`** — the phased plan, sections
   A–N. Phase 1 is done; Phases 2–7 are not.
3. `docs/adr/0001-ranking-executes-in-worker.md` — why ranking moved to the
   Worker.

### What is true about it now

- `for_you` is the control arm and, since 2026-09-20, the only live arm
  (`docs/adr/0008-for-you-is-control-single-live-arm.md`). `completion_first`
  is parked at weight 0 as the challenger to reopen with.
- The challenger is **not** `recency`: on this corpus `for_you` and `recency`
  share 100% of their top ten for a cold reader and 80% for a reader with two
  weeks of history. `completion_first` shares 30–40%.
- Every comparison is **reader-level**. One reader is one sample however much
  they read. An interval spanning zero reports `inconclusive`, never "no
  difference"; below the minimum readers per arm nothing is estimated at all.
- **No experiment has produced a readable result yet**: with one live arm there
  is nothing to compare, by design.
- `for_you` has a semantic source: `multilingual-e5-small` embeddings
  (`docs/adr/0012-single-embedding-model.md`).
- A local database differs from production. Measurements quoted in the
  research documents were taken locally and are labelled as such; re-measure
  before citing one as a production figure.

### The honest limits

- At ~50 active readers a +30% difference in reading time is detected about 15%
  of the time. The console says so per comparison rather than printing a verdict.
- The design is between-reader, which is the weak design at this scale.
  Interleaving is in the schema but not in the serving path.
- Weights are hand-set. Nothing is trained.
- No candidate generation beyond a bounded, language-filtered candidate set
  (400 newest published boks).
- No explicit negative feedback (`not interested`, `hide author`). It existed in
  the original backend and is the cheapest remaining source of the variance
  this corpus lacks.

---

## Identity, because it changed twice

Worth reading before touching anything that shows a name.

- A **person** has one name: their `@handle`. Derived from the email local part
  at sign-up, with a random suffix on collision, editable in settings. There is
  no display name.
- A **boks** has a byline, `reels.author_name`, chosen when publishing and
  defaulting to whatever that author used last time. It is a pen name and is
  *supposed* to be independent of the account: changing your nickname moves your
  `@handle` everywhere but never rewrites work you already published.
- A handle is never stored on the work: `reels` has no handle column (dropped
  in `20261116110000`); `boks_reels.author_handle` is joined from
  `boks_public_identity`, '' for a piece with no account behind it.
- **The profile row is created in exactly one place**:
  `getCurrentBoksUserContext` in `lib/boks/supabase-client.ts`, which calls
  `ensure_boks_user_profile` when a signed-in reader comes back without a
  handle. It used to be created only by the magic-link completion path, which
  reads a record written by the device that *asked* for the link - so a link
  asked for on a phone and opened on a laptop produced a session with no
  profile, no `@nickname`, and "@reader" on every surface. Every screen reads
  identity through that one function, so keep the guarantee there rather than
  repeating it per screen.
- **The nickname's shape is a product rule**: English letters, digits and
  underscores, 3 to 24 characters, starting with a letter. It lives in three
  places that are asserted to agree - `boksHandlePattern` in
  `lib/boks/contracts.ts`, `boks_handle_is_valid()`, and the
  `user_profiles_handle_format` constraint. Derivation from an email sanitises
  (`normalize_boks_handle`); an explicit request is refused with the rule named,
  never silently renamed.
- The byline field is prefilled from `get_my_default_author_name()`, which
  returns the author's last *non-empty* byline, or `''` if they have never
  printed one. So a first-time author sees an empty field and publishes under
  their `@nickname` alone; an author writing a series gets their pen name back
  and has to clear it to drop it.

The intermediate state — a byline silently snapshotted from the profile — drifted
and was removed. If you find yourself copying a name into another table, that is
the mistake being repeated.

---

## How the reader is operated

Settled on 2026-09-19 after the controls and the pull to the next bok were
reported as not working. The rules live as tested pure functions in
`components/boks/reader-navigation.ts`; `reader-feed.tsx` only wires them.

- **The page follows the finger.** A swipe from right to left opens the next
  bok, left to right the previous one, and a trackpad agrees when two fingers
  move the same way. It was backwards on every phone until 2026-09-19: the
  product spec said "movement toward the left opens the previous bok", which
  folded a tap on the left edge together with a finger moving left, and one
  rule was shared by touch and trackpad although a wheel's delta has the
  opposite sign of a finger's. The trackpad came out right, the phone wrong.
  `horizontalWheelIntent` now converts the wheel into drag coordinates, the
  way the vertical pull always did.
- **The controls appear only when asked for.** A tap on the text toggles them;
  nothing else brings them up - not a new bok arriving, not a scroll, not a key.
  They used to flash in on every arrival, three separate times in the code, and
  on a phone a tap did nothing at all: the touch handler looked only for swipes
  and the pointer handler returns for touch.
- **An explicit open stays open** until the next tap, a scroll, or a change of
  bok. There is no fade timer - someone who opened the controls to like a piece
  should not watch them vanish while deciding.
- **On touch every tap toggles, even at the edges.** A phone is narrow, edge
  zones would cover half of it, and reaching for the controls must not jump to
  another bok. On touch, changing bok is a swipe or a pull. A mouse keeps its
  edge clicks.
- **Not a tap:** movement over 10px, a hold over 450ms (that is how a line gets
  selected), or a touch within 150ms of the text scrolling (that touch stops a
  flick; it is not a request).
- **The pull to the next bok has to be meant.** The first 18px count for
  nothing and the pull is 150px, where it used to be 104px from the first
  pixel - which a short poem, being at its end the moment it opens, tripped on
  an ordinary flick.
- **The pull is visible and has an armed state.** The cue shows from the moment
  the pull engages (its opacity used to equal progress, so it was a ghost for
  most of the gesture and was removed the instant it filled). Full, it turns
  solid, grows, says `release for next bok` and ticks once; letting go commits,
  pulling back disarms.
- **A trackpad commits on "release" too.** A wheel has no let-go, so the wheel
  going quiet for 450ms stands in for it - longer than the 300-400ms pauses
  trackpad momentum makes inside one swipe - and the armed cue is held at least
  320ms. It used to change bok mid-flick, the moment the travel filled.
- **Space and the down arrow scroll.** They used to change bok outright, so the
  first press threw someone paging through a long story out of it. Now they
  scroll a screen or a few lines, and change bok only from the end of the text.
  The side arrows change bok from anywhere.
- **Likes and replies show their count to the right of the icon, always** -
  zero included, muted. The like total is the public aggregate (how many, never
  who): the feed RPC already returned it to every client and the display row
  dropped it; a boks opened outside the slate (shared link, history) gets it
  from `get_bok_reactions` (migration `20260919140000`). The number on screen
  is `displayedLikeCount(total, likedOnServer, likedNow)`, so it moves the
  moment the heart does and does not double-count after the reload.
- **Acting on a boks never moves the reader off it.** Liking, replying and
  sharing reload the feed, and a like raises the boks's fatigue, which ranks it
  out of the 80-item slate - so the reader used to land on a stranger's piece
  after every like. The boks on screen is now found by id in each new feed, or
  carried into it at the reader's place (`holdPinnedStory`, the `hold` state in
  `reader-feed.tsx`, resolved during render so no wrong frame is committed).
  Only a reload that changes the reading languages lets it go. A boks carried
  out of the slate holds its total *without* this reader's like and keeps the
  like in local state, because `likedStoryIds` covers the slate only.
- **Arriving at a boks is keyed on its id alone.** The arrival effect - scroll
  to top, restart the reading clock, one impression, controls down - used to
  depend on the story object and on callbacks that change when the comment
  sheet opens, so a like, a reply or just closing the replies re-ran it: the
  text jumped to the top, the rail vanished, and a duplicate impression was
  logged. Expect impression counts per reader to drop from here on; earlier
  data is inflated by it.
- **Never glue a Tailwind utility to an interpolation.** Tailwind finds classes
  by scanning source text, so `` `pointer-events-auto${x}` `` generates nothing.
  That shipped once on 2026-09-19: the rail buttons inherited the rail's
  `pointer-events: none` and every tap on the heart fell through to the reader
  (near the right edge, that turns the page). Build class lists from whole
  literals; `ActionButton` joins an array.

## Deliberate product constraints

These are decisions, not omissions. Changing one is a product change.

- No passwords anywhere. Passwordless email links only.
- Readers never choose genre, mood, a catalogue item, or an algorithm.
- Language is the one exception, and it is not a preference. What you can
  read is a capability, so it is a hard filter the reader controls; what you
  like is a preference, so it stays the ranker's to infer.
- The reading surface shows no metadata about a piece: no reading-time estimate,
  no genre or mood tags. They are ranking inputs, never furniture.
- Guests read a limited number of boks, then must sign up. Guests may read
  comments; liking, commenting and following need an account.
- Every boks needs admin approval before publication. Three submissions per
  author per UTC day.
- `likes` and `comments` are product features (like state, the thread) and are
  never used as behavioural metrics. Reader behaviour comes from
  `recommendation_events` only. (The `views` table was dropped on 2026-11-16.)

---

## Queued work

Agreed follow-ups, in the order they are worth doing:

1. **Derive genre and mood from the text - now the most valuable thing left.**
   The pickers are gone and both columns keep their table defaults, so all 457
   boks carry `literary`/`quiet` and `tasteMatch` has one bucket to learn from.
   With the whole catalogue also under one publisher account, the byline is the
   *only* diversity dimension the ranker has, and its streak penalty is a soft
   weight rather than a rule - so the feed leans hard on short verse and can
   still put three Teasdale poems together. Deriving genre and mood from the
   text, the way `reading_shape` already is, gives the ranker something to
   differentiate on and makes the experiment measurable. Consider also making
   an author streak a constraint in slate selection rather than a penalty.
2. **More Russian prose, and any Gogol at all.** The Russian load came out
   301 verse to 148 prose, because a lyric is always short and a story often is
   not: 162 candidates were refused for running past fifteen minutes, and every
   one of Gogol's short pieces was among them. The verse-heavy feed the English
   corpus already had is now more so. The fix is acquisition, not engineering -
   raise the per-author quota for the prose writers in
   `scripts/wikisource-sources.json` and re-run `npm run corpus:fetch-ru`,
   which oversamples four candidates for every piece it keeps.
3. **Move the remaining error displays onto `readableBoksError`.** Roughly
   twenty call sites still test `error instanceof Error`, which nothing thrown
   by `supabase-js` satisfies, so the database's own message is replaced by a
   generic line. Done for the account panel and the author console; follows,
   comments and reader events are still swallowing theirs.
4. **Rotate the Resend API key and re-push the SMTP password.** The key was
   pasted into a chat on 2026-09-17, which makes it exposed by this project's
   own rule, and `config push` then made it the production SMTP password -
   where the previous, unexposed key had been. Rotating in Resend breaks
   production email until the new key is pushed, so the two steps go together:
   create the new key, then `RESEND_API_KEY=... npx supabase config push` from
   a shell, never through a chat.
5. **Delete the dead `Story.likes` plumbing on the Supabase path.** It carries
   the viewer's own 0-or-1 and nothing reads it now that the action rail shows a
   like as a state. With the D1 path removed nothing fills it with a real
   total either; the field and the `likedSet` argument to
   `mapSupabaseReelToStory` can go.
6. **Apply the sender address, then prove delivery to a third party.** The
   domain work is done and `config.toml` is updated; what remains is pushing
   it and then actually sending a magic link to an address that is not the
   account owner's. Until that arrives in someone else's inbox, "email
   works" is an assumption - the sandbox sender delivered to the owner and
   looked healthy for months.

---

## What the analytics can prove

Assessed claim by claim against the thesis title in
`docs/analytics-and-thesis-readiness.md`. In short: behavioural evaluation is
the strongest part and is reproducible from an exported CSV; cohort-awareness
is now mechanically possible and waits on sample size; the sequential dimension
was collected and unanalysed until the slate-position panel; **regression
testing is genuinely missing** - the divergence gate runs as a script and
stores nothing, so nothing can say whether a change altered ranking.

Added in this pass:

- **How much data do we need?** - the headline comparison replayed on the first
  *k* readers of each arm, so the interval narrowing is shown rather than
  asserted, beside projections of what a larger sample would buy. This is the
  answer to "how do the metrics move as readers arrive".
- **Cohort and tenure on every outcome row**, and the comparison split into
  first-week and later readers. A pooled estimate hides an arm that helps one
  group and hurts the other.
- **Slate position effects** - reading by position in the slate, per arm. Two
  arms can reach the same completion rate by retrieving better or by ordering
  better, and only position separates them.
- **Export reader rows** - the analysis unit as CSV with a note stating the
  unit and the trap, reader ids pseudonymised, so the intervals can be
  recomputed without this codebase.
- **"How this is measured"** notes on the metrics most likely to be misread,
  each saying what the number is, how it is computed, and what it is not.

The two gaps that stand between this and the thesis as titled are
**interleaving** (designed, not built - without it a 50-reader A/B resolves
nothing below about +85%) and a **stored ranker baseline** for regression
testing.

One milestone worth recording: on the 457-piece catalogue the divergence gate
now reports the arms agreeing on about 10% of their top ten. At 37 demo boks it
reported them indistinguishable, which meant no experiment could have said
anything at all.

---

## What the UX audit found

Walked end to end on the real catalogue, as a guest and as a signed-in reader.

**Works, and reads well:** landing straight into a piece with no signup wall;
read → next; the reading-limit gate at 15 pieces, which states plainly what it
is; like, comment and follow each explaining why an account is needed rather
than just refusing; the per-boks **⋯** menu, copy link and report (open to
guests, because the person whose work was taken need not have an account);
nickname, sign-out and reading history; publishing with the rights attestation.

**Fixed during the audit:**

1. **257 of 457 boks were unreachable.** Candidate retrieval was the newest 200
   by `created_at`. Nothing the ranker does can surface a piece it never sees.
   Retrieval now takes half the slate from the newest and half at random from
   everything else. Measured after: a fresh slate spans 1 to 14 minutes and 19
   writers, where before it was 1 to 2 minutes and nothing else.
2. **A writer's name led to the publisher.** Tapping "Emily Dickinson" opened
   `@boks · 457 boks` as an alphabetical dump. The byline is now two targets:
   the name opens the writer, the `@handle` opens the account that published
   them, and the publisher view is indexed by its 24 writers rather than by 457
   titles.
3. **Follow said "Follow" under a writer's name** while following the
   publisher. It now reads `Follow @boks`, with a line saying that it brings
   everything they publish, not only that writer.
4. **Every imported piece shared one timestamp**, which left the freshness
   signal nothing to read. Each piece now carries its volume's publication
   year, 1609 to 1922.

**Not a defect, worth knowing:** a reader in the completion-optimised arm sees
almost only short verse, because on a catalogue mixing one-minute poems with
fourteen-minute stories, optimising for completion means short pieces. Measured
against `for_you` in isolation, length does not affect its score at all and a
long piece after short ones is boosted. This is the experiment doing its job -
and it is far more meaningful on 457 mixed pieces than it was on 37 demo ones.

---

## Known open issues

Small, real, and written down so they are not rediscovered:

- `minimumImpressionsPerArm` is still editable in the experiment editor and
  stored, but nothing reads it — the reader-level minimum replaced it.
- `boksOpened` is counted per day and summed, so a reader who reopens the same
  boks on two days is counted twice.
- Reading fatigue for anonymous readers is per browser, so the same guest on two
  devices has one arm and two "already read" sets.
- ~~Deleting an account failed if any of its boks had no byline.~~ Resolved:
  both the admin delete (`20260919200000`) and a reader's own delete
  (`20260919260000`) archive the work first and give it the byline
  "Deleted author".
- In the reader's focus mode the action buttons are `pointer-events: none`, so
  liking from a fully immersed state takes two taps.
- **A cold Worker can leave the reader on `Loading` for eight seconds or more.**
  `POST /api/feed` is the whole first paint, and it does an `order by random()`
  over the catalogue on a cold isolate. It resolves correctly, so this is
  latency rather than a fault, but it is the first thing a new reader sees and
  the catalogue is only going to grow.
- `status` in `useBoksData` is a message channel that also carried the load
  phase; `phase` now exists beside it. The ~20 remaining `setStatus(...)` error
  sites still mix notices and failures into one string.
- **Author affinity is keyed on the publishing account, so personalisation by
  author does not work at all.** `authorAffinity` is looked up as
  `profile.authorAffinity[candidate.authorUserId]`, and every one of the 906
  pieces carries the same `author_user_id` - the `@boks` account. So a reader
  who liked one Chekhov story gets an identical author affinity for every piece
  in the catalogue, Pushkin and O. Henry included. This is the same defect that
  was found and fixed for the *diversity penalty*, which now keys on the byline
  (`lib/boks/recommendations/strategies/for-you.ts`, "Author identity for
  diversity, falling back to the handle") - the affinity signal was left on the
  account. Worse, `classify()` feeds `authorAffinity` into the candidate's
  `source`, so the `discovery` family collapses for any reader with a positive
  history and the exploration machinery is effectively off. Verified in code
  2026-09-16. **Fix before any hypothesis about personalisation quality is
  measured**, because right now the personalised arm is barely personalised.
- **The read/skip label is language-dependent, and half the catalogue is now
  Russian.** `expectedReadingSeconds` is `wordCount / 238 * 60` - words at an
  English word length - while `minutes` was moved to character pacing precisely
  because word pacing is not language-neutral. A Russian word is 6.06
  characters against English's 5.44, so for the same amount of text a Russian
  piece has ~10% fewer words, a lower `expected`, and earns `complete` on less
  actual reading. Every metric built on this label is biased between languages.
  The label also ignores `reading_shape` although 477 of 906 pieces are verse,
  which is read more slowly per word than prose. This matters more than it
  looks: the label is the proposed primary outcome metric for the thesis.
- **`coldStartPrior` is called with the piece's own `createdAt` in the `now`
  position** (`for-you.ts:511`, inside `explorationBudgetBoost`), so
  `days` is always 0 and the `followers <= 30 and days <= 14` branch is
  vacuous - a five-year-old piece looks as new as one published today. The
  other call site passes `now` correctly.
- **No popularity baseline in the strategy registry.** Registered:
  `for_you`, `balanced`, `completion_first`, `discovery`, `taste_match`,
  `reaction_first`, `recency`, `random_control`. MostPop is the baseline a
  recsys reviewer expects first and is often hard to beat; its absence is a
  methodological gap for the thesis, not just a missing feature.
- **`docs/research/recsys-system-report.md` §16-17 is stale by an order of magnitude** - it
  reasons about 38 published pieces where there are now 906, so its arm
  divergence table and its justification of the live split are no longer valid.
- **Fixed 2026-09-19: a per-boks share link opened a different boks.** Two
  causes. `loadSupabaseStory` filtered `published_boks` on `status`, which the
  view does not expose (it is published-only by definition), so PostgREST
  answered 42703 for everyone - and it returned null for guests outright, who
  are most of the people a link is sent to. Then, when the boks happened to be
  in the first feed, `openReadBoks` jumped to an index taken from that feed
  just as the page's second feed request (the one adopting the account's
  reading languages) landed. It now always fetches by id and is open to guests,
  and the reader stays on the boks on screen through a reload (see "How the
  reader is operated"). The two degraded-feed fallbacks had the same `status`
  filter and were fixed with it.
- **A bilingual reader is served about two English pieces for every Russian
  one** (measured in the candidate pool: 132 to 68). Each piece carries its
  real publication year so the freshness signal has 115 distinct years to read,
  and the English corpus was printed 1906-1922 while much of the Russian is
  19th century - so the "newest half" of retrieval skews English. The random
  half balances it and a reader who names one language is unaffected, but the
  feed is not evidence of a language preference until this is accounted for.
- **Genre and mood are no longer chosen by anyone.** The submission form lost
  both pickers, and the columns keep their table defaults (`'literary'`,
  `'quiet'`), so every new boks arrives with the same pair. `tasteMatch` in the
  ranker is built from a reader's genre and mood affinity, so that signal now
  has one bucket to learn from and goes flat as the seed catalogue is diluted.
  The fix is to derive both from the text, the way `reading_shape` already is -
  not to put the pickers back.
- **Most database refusals are still swallowed on screen.** Nothing thrown by
  `supabase-js` is an `Error`, and roughly two dozen call sites test
  `error instanceof Error ? error.message : "Could not ..."`, so the message the
  RPC wrote is replaced by a generic line. `readableBoksError` in
  `lib/boks/errors.ts` fixes this, and is wired into the account panel and the
  author console - the two places a refusal is aimed at a reader. The remaining
  sites (follows, comments, reader events) should move to it too.
- `mapSupabaseReelToStory` still fills `Story.likes` with the viewer's own
  `0 or 1`, which nothing reads now that the action rail shows a like as a state
  rather than a count. The D1 path that filled it with a real total is gone,
  so the field and the `likedSet` argument can go.

---

## Where to start, by task

| Task | Read |
|---|---|
| Get a local environment working | `docs/local-environment-runbook.md` |
| Deploy, or manage services | `docs/hosting.md`, `docs/local-agent-infrastructure.md` |
| Change the recommender | `docs/research/recsys-system-report.md`, then the plan |
| Add or change a metric | `docs/admin-metrics.md` |
| Change product scope | `specs/boks-product-spec.md` |
| Pick up in-flight work | GitHub Issues (`docs/agents/issue-tracker.md`), then the newest file in `docs/handover/` |
