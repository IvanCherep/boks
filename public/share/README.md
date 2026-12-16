# Share poster assets

The `/b/[id]/image` Worker route renders the same portrait composition as the
reader's Share bok card. It reads one published bok, never a catalogue dump.

`art/*.jpg` are JPEG copies of registered WebP covers; Satori/Resvg cannot
decode WebP. Series copies come from `public/series/` (Pillow RGB,
quality 90, optimize). The restored `dream-parting-kiss.jpg` uses Sharp,
JPEG quality 90, mozjpeg, from the matching WebP; its source is the first
scene in `public/poetry/dream-within-dream/`. Catalogue copies come from
`public/covers/`, with the same UUID basename (Sharp, JPEG quality 88,
mozjpeg). Both keep the source's 720×1280 pixels, without another crop or
resize. The shared artwork resolver selects the matching JPEG and authored
crop. When adding either kind of cover, add its JPEG here too; the poster
asset test checks both registries. New shares include the version from
`lib/boks/share-link.ts` so messengers can request the updated poster.

`fonts/source-serif-4-italic.ttf` combines static instances of the installed
`@fontsource-variable/source-serif-4` 5.3.0 standard italic Latin and Cyrillic
WOFF2 subsets: FontTools `instantiateVariableFont` with `wght=400, opsz=60`,
then `flavor=None` and `fontTools.merge.Merger` to combine their character maps.
The existing Source Serif licence is in `/licenses/source-serif-4-OFL.txt`.

`fonts/noto-sans.ttf` is Noto Sans from the Google Fonts `ofl/notosans`
repository, instantiated at `wght=400, wdth=100` and subset to U+0000–U+24FF.
This keeps Cyrillic bylines as well as Latin. Licence: `/licenses/noto-sans-OFL.txt`.

These static fonts avoid WOFF2 and variable-font decoding in the image renderer.
They are assets, not part of the reader's font downloads. The PNG is generated
on demand and cached for five minutes; publication is checked before the
Worker's image cache is read.

## Book link cards

`fonts/source-serif-4-400.ttf` is Source Serif 4 upright at weight 400, the
face of the designer's book preview kit (boks-book-preview-kit v1.1,
2026-12-13): its Latin and Cyrillic `wght` WOFF2 subsets (the same files as
`@fontsource-variable/source-serif-4`) instanced and merged with FontTools.
`books/moire-1200x630.png` is the kit's moire as white on transparency, cropped
as the kit shows it, its fade baked in; `books/ribbon-213x60.png` is the right
end of the kit's boks ribbon. All three are made by
`scripts/images/book-card-assets.py <kit folder>`, which also writes the
face's widths to `lib/boks/author-books/card-type-metrics.ts`. Licence:
`/licenses/source-serif-4-OFL.txt`.

`fonts/source-serif-4-display-700.ttf` is Source Serif 4 Display Bold (the
визитка's name face, from the designer's kit Boks-Author-Desk-2026-12-16),
WOFF2 to TrueType with FontTools, subset to Latin, Latin-1, Cyrillic and
general punctuation (`pyftsubset --layout-features=kern,liga,calt`). Same
licence as above.

`card/card-ground-1200x630.jpg` is the fixed part of a визитка's link picture
(`app/a/[handle]/card/card.jpg`): the dark stage and the blank card, paper,
sheen, shadow and boks disc, drawn by Chromium from `app/author-card.css` at
1200x630 with the stage's drift stopped, JPEG quality 92. The server writes the
name, role and address on it (`lib/boks/author-card/card-image.tsx`); redraw it
when the card's look changes, and bump `cardImageTemplate` there.
