/**
 * The boks wordmark as the design kit draws it: the brand file's letters (public/author/boks-wordmark.svg),
 * filled with the surrounding red, never a font. On the phone's Главная it stands alone, without the
 * seasonal ornament: the ornament covered the «s» there.
 */
const wordmark = "/author/boks-wordmark.svg";

export function Wordmark({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 860 386" aria-hidden="true">
    {["b", "o", "k", "s"].map((letter) => <use key={letter} href={`${wordmark}#letter-${letter}`} />)}
  </svg>;
}

/** The side column's mark: «b.» while narrow; the rest of the word is revealed as it opens and the dot rolls away. */
export function SidebarMark() {
  return <svg className="bx-brand" viewBox="0 0 860 386" aria-hidden="true">
    <use href={`${wordmark}#letter-b`} />
    <g className="bx-brand__tail">
      {["o", "k", "s"].map((letter) => <use key={letter} href={`${wordmark}#letter-${letter}`} />)}
    </g>
    <g className="bx-brand__dot"><use href="/you/boks-monogram.svg#mono-dot" /></g>
  </svg>;
}
