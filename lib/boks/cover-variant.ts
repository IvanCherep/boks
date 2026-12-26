/**
 * Smaller copies of covers, made ahead (`scripts/images/cover-variants.mjs`):
 * `<name>.s.webp` 540 px wide for shelf cards, `<name>.t.webp` 192 px for
 * thumbnails. The server build has no native image library, so nothing is
 * resized on request. Covers are 720 px wide
 * (the catalogue's v3 set 941); a card 177 CSS px wide on a
 * 3x phone needs 531, a 64 px thumbnail 192.
 */
export type CoverVariant = "s" | "t";

export const coverVariantWidths: Record<CoverVariant, number> = { s: 540, t: 192 };

/** Width of the full cover the variants are made from. */
export const coverFullWidth = 720;
/** The catalogue's redrawn set (`<id>-v3.webp`, lib/boks/catalogue-artwork.ts) is wider. */
const catalogueFullWidth = 941;
const catalogueSet = /^\/covers\/[0-9a-f-]{36}-v3\.webp$/;

const local = /^\/(series|covers)\/([A-Za-z0-9_-]+)\.webp$/;
const linkOnly = /^\/l\/([A-Za-z0-9_-]{22,64})\/f\/cover\.webp$/;

/** The address of `src`'s smaller copy, or `src` itself when it has none. */
export function coverVariant(src: string, variant: CoverVariant) {
  if (local.test(src)) return src.replace(/\.webp$/, `.${variant}.webp`);
  if (linkOnly.test(src)) return src.replace(/cover\.webp$/, `cover.${variant}.webp`);
  return src;
}

/**
 * `srcSet` for a cover shown at most `cssWidth` wide: the smaller copy and the
 * full one, so a phone takes the copy and a wide screen the original.
 * Undefined when `src` has no copies.
 */
export function coverSrcSet(src: string | null | undefined, variant: CoverVariant) {
  if (!src) return undefined;
  const small = coverVariant(src, variant);
  if (small === src) return undefined;
  return `${small} ${coverVariantWidths[variant]}w, ${src} ${catalogueSet.test(src) ? catalogueFullWidth : coverFullWidth}w`;
}
