import { Fragment, type ReactNode } from "react";
import { italicRuns } from "@/lib/boks/italic";

/**
 * A line of a bok's text with the author's italics (`*слово*`) drawn as `<em>`.
 *
 * `highlight` marks a stretch of the plain text (offsets counted without the
 * asterisks, as `stripItalic` gives it) - the passage a letter points to - in a
 * `<mark>` with `highlightClassName`, italics kept inside it.
 */
export function ItalicText({
  text,
  highlight,
  highlightClassName,
}: {
  text: string;
  highlight?: { start: number; end: number } | null;
  highlightClassName?: string;
}) {
  if (!highlight && !text.includes("*")) return <>{text}</>;
  const runs = italicRuns(text);
  if (!highlight) return <>{runs.map((run, index) => piece(run.text, run.italic, index))}</>;

  // Cut the runs at the highlight's edges, then wrap the middle.
  const before: ReactNode[] = [];
  const inside: ReactNode[] = [];
  const after: ReactNode[] = [];
  let at = 0;
  let key = 0;
  for (const run of runs) {
    const from = at;
    const to = at + run.text.length;
    at = to;
    const cuts = [from, Math.max(from, Math.min(to, highlight.start)), Math.max(from, Math.min(to, highlight.end)), to];
    const parts = [before, inside, after];
    for (let part = 0; part < 3; part += 1) {
      if (cuts[part + 1] > cuts[part]) parts[part].push(piece(run.text.slice(cuts[part] - from, cuts[part + 1] - from), run.italic, key++));
    }
  }
  return (
    <>
      {before}
      {inside.length > 0 && <mark className={highlightClassName}>{inside}</mark>}
      {after}
    </>
  );
}

function piece(text: string, italic: boolean, key: number) {
  return italic ? <em key={key}>{text}</em> : <Fragment key={key}>{text}</Fragment>;
}
