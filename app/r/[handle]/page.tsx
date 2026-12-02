import type { Metadata } from "next";
import { OpeningReader } from "./opening-reader";

/**
 * A reader's page, `/r/<handle>` (ADR 0018). The reader is one stateful
 * surface, so the handle is handed to it and the page opens over the feed,
 * as an author's link does (`app/a/[handle]`). Readers are private people:
 * their pages are not offered to search engines, and a link preview names
 * boks, not them.
 */
export const metadata: Metadata = {
  title: "boks",
  robots: { index: false, follow: false },
};

export default function ReaderPage() {
  return <OpeningReader />;
}
