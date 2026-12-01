# The boks ribbon: the reference

`boks-ribbon.png` (1200x108) is the reference for the yellow ribbon on every
picture boks draws for sharing (`components/boks/story-kit/kit-render.ts`,
`ribbon()`). Given by the user on 2026-12-01, to replace the old ribbon with
a shadow, which looked like a button standing on the floor.

Flat, no shadow, no gloss. Measured on the reference, as parts of the band's
height `h`:

| Part | Colour | Size and place |
|---|---|---|
| Band | `#FFE43B` | height `h`, round ends of radius `h/2` (on a card it comes in from the left edge, so only the right end shows) |
| Knob | `#E44730`, rim `#C63A28` | diameter `0.76h`, centred in the right end (`h/2` from it); rim `0.028h` |
| Word "boks" | `#202A23` | the wordmark `public/share/curtain/stage/boks-ink.webp`, height `0.585h`, its top `0.167h` below the band's top, ending `0.333h` before the knob |

The colours are kept in code as `ribbonColors` in `kit-render.ts`.
