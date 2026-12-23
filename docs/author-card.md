# Визитка (author card)

An author's business card: `/@handle/card`, with every material at
`/@handle/card/materials`. Built 2026-12-17 from the designer's kit
Boks-Author-Desk-2026-12-16. Since 2026-12-23 the author chooses how the card
looks, one of 26 designs (kit Boks-Author-Card v152).

## What readers see

- `/@handle/card`: the printed card in the design its author chose (name,
  "Автор boks", the address where the artwork leaves room for it) on a dark
  stage, with the author's links ("Где найти автора"), up to
  three chosen materials, "Все материалы автора", "Читать на boks" and
  "Скопировать ссылку".
- `/@handle/card/materials`: every material, with search, kind and year
  filters, 50 at a time.
- A link to the card previews as the card itself:
  `app/a/[handle]/card/card.jpg` draws it at 1200x630
  (`lib/boks/author-card/card-image.tsx`). The fixed part is one picture per
  design in `public/share/card/` (`scripts/images/card-grounds.mjs`); the
  server writes only the words. The picture's address carries `cardImageKey`
  and the design, so a new name or a new look gets a new picture. Bump `cardImageTemplate` (model.ts) when the drawing changes.
- Covers are served by `/card-covers/<id>?v=<version>` (immutable when the
  version matches).

- `?design=<id>` shows one design whatever the author chose (kept on the way
  to the materials and back, and in the link copied there). Without it, as in
  every ordinary link, the page shows the author's choice, so a shared link
  follows it when it changes. An unknown id is ignored.

Only a published page has a card. Readers never load more than one author's
card or materials.

## The designs

- `lib/boks/author-card/designs.ts` is the catalogue: id, names in both
  languages, where the words may lie, inks. The database accepts the same ids
  (`boks_card_designs()`; `designs.test.ts` compares the two). A new design
  needs its line there, artwork in `public/card/art/` (about 1672 px and a
  680 px copy in `thumbs/`), its crop in `app/card-print.css` if it is not the
  whole picture (then the same crop in `card-reflection.ts`), a ground for the
  link picture, and a migration with the new list.
- `print-type.ts` sets the words from a table of the faces' widths
  (`print-type-metrics.ts`, `scripts/images/card-type-metrics.py`), the same
  on the server, in the browser and in the link picture: whole words, then
  hyphens, letters only as a last resort. An address that would be too small
  to read is not printed.
- `components/boks/author-card/print.tsx` is the one drawing of a card;
  `card-stage.tsx` makes the open one lean and catch the light, loads the
  thumbnail first and the artwork after. Lists load thumbnails only, near the
  screen. With reduced motion the card lies still.
- Cabinet (`author-cabinet/card-designs.tsx`): six on "Моя визитка", all at
  `/author#card-designs`, one tried on at `/author#card-design/<id>`, which is
  the reader's own page. Only «Выбрать» saves (`set_my_author_card_design`).

## What the author does

Cabinet, "Моя визитка" (`/author#card`; Workshop top link "Визитка"; the
cabinet library strip). Links (social networks and sites, at most 12),
materials (at most 300: link, title, kind, source, date, person, a line
about it, up to 8 other links, a square cover), the star for the card (at
most 3), order (drag a row by its handle, or arrow keys, Home and End on it;
materials also have the «Порядок» mode), "Вставить список" (a pasted list is read by
`lib/boks/author-card/link-list.ts` and checked by the author before
anything is added), delete with "Вернуть" (restorable for 7 days).

Editors edit the same way through the page's editor access
(`boks_books_space`).

## Rules (the database has the last word)

`supabase/migrations/20261217100000_boks_author_cards.sql`, the design in
`20261223100000_boks_card_designs.sql`:

- Tables `author_card_channels`, `author_card_materials`,
  `author_card_covers`. RLS on, no table grants: only the functions below.
- Addresses are http(s) with a host, no credentials. A network link must
  open on the network's own https host and not be a share dialog
  (`channelHref`).
- Duplicates are compared by `boks_card_url_key` (no scheme, www, tracking
  tail, trailing slash).
- Every edit carries the row's version: a stale one is refused (40001).
- Covers: JPEG or WebP, 300 B to 400 KB, made in the browser as a 320 px
  square (`prepareCardCover`).
- An author without a page but with a published bok gets their published
  page on the first save, as with books.

Author RPCs: `get_my_author_card`, `save_my_author_card_channel`,
`save_my_author_card_material`, `add_my_author_card_links`,
`set_my_author_card_pick`, `remove_my_author_card_item`,
`restore_my_author_card_item`, `save_my_author_card_order`,
`set_my_author_card_design`.
Reader RPCs: `get_boks_author_card`, `get_boks_author_card_materials`,
`get_boks_card_cover`.

Checks: `scripts/local-supabase/checks.sql` (визитка block),
`lib/boks/author-card/model.test.ts`, `lib/boks/author-card/designs.test.ts`.
