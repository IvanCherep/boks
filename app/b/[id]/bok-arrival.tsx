import { ReaderFeed } from "@/app/boks-client";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { loadArrivedBok } from "@/lib/boks/arrival-story";

/**
 * The reader, opened on a bok a link names: `/b/<slug>`, and `/?bok=` sent
 * before. The bok comes with the HTML and is on screen from the first paint
 * (ADR 0021). `line`: a line a reader sent opens as their letter, so the bok
 * waits under the loading screen rather than showing first.
 */
export async function BokArrival({ id, line = false }: { id: string; line?: boolean }) {
  const arrived = id && !line ? await loadArrivedBok(id) : null;
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="feed" arrival={id ? { kind: "bok", id, ...(arrived ? { arrived } : {}) } : null} />
    </BoksErrorBoundary>
  );
}
