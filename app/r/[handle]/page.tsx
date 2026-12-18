import type { Metadata } from "next";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "@/app/boks-client";

/**
 * A reader's page, `/r/<handle>` (ADR 0018): the reader, opened on it, as an
 * author's link does (`app/a/[handle]`). Readers are private people: their
 * pages are not offered to search engines, and a link preview names boks, not
 * them.
 */
export const metadata: Metadata = {
  title: "boks",
  robots: { index: false, follow: false },
};

export default async function ReaderPage({ params }: { params: Promise<{ handle: string }> }) {
  let handle = String((await params)?.handle ?? "");
  try { handle = decodeURIComponent(handle); } catch { /* read as it is */ }
  handle = handle.replace(/^@+/, "").toLowerCase();
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="home" arrival={handle ? { kind: "reader", handle } : null} />
    </BoksErrorBoundary>
  );
}
