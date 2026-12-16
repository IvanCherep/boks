# Визитка (author card)

An author's business card: `/@handle/card`, with every material at
`/@handle/card/materials`. Built 2026-12-17 from the designer's kit
Boks-Author-Desk-2026-12-16. It is the first part of the cabinet redesign.

## What readers see

- `/@handle/card`: the printed card (name, "Автор boks", address, the boks
  disc) on a dark stage, with the author's links ("Где найти автора"), up to
  three chosen materials, "Все материалы автора", "Читать на boks" and
  "Скопировать ссылку".
- `/@handle/card/materials`: every material, with search, kind and year
  filters, 50 at a time.
- A link to the card previews as the card itself:
  `app/a/[handle]/card/card.jpg` draws it at 1200x630
  (`lib/boks/author-card/card-image.tsx`). The fixed part is
  `public/share/card/card-ground-1200x630.jpg`; the server writes only the
  words. The picture's address carries `cardImageKey`, so a new name gets a
  new picture. Bump `cardImageTemplate` (model.ts) when the drawing changes.
- Covers are served by `/card-covers/<id>?v=<version>` (immutable when the
  version matches).

Only a published page has a card. Readers never load more than one author's
card or materials.

## What the author does

Cabinet, "Моя визитка" (`/author#card`; Workshop top link "Визитка"; the
cabinet library strip). Links (social networks and sites, at most 12),
materials (at most 300: link, title, kind, source, date, person, a line
about it, up to 8 other links, a square cover), the star for the card (at
most 3), order, "Вставить список" (a pasted list is read by
`lib/boks/author-card/link-list.ts` and checked by the author before
anything is added), delete with "Вернуть" (restorable for 7 days).

Editors edit the same way through the page's editor access
(`boks_books_space`).

## Rules (the database has the last word)

`supabase/migrations/20261217100000_boks_author_cards.sql`:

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
`restore_my_author_card_item`, `save_my_author_card_order`.
Reader RPCs: `get_boks_author_card`, `get_boks_author_card_materials`,
`get_boks_card_cover`.

Checks: `scripts/local-supabase/checks.sql` (визитка block),
`lib/boks/author-card/model.test.ts`.
