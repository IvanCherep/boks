import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "../boks-client";

/** Search: an author, a title or a line. The same reader as `/`, opened on this page. */
export const metadata: Metadata = {
  title: "Поиск · boks",
  alternates: { canonical: `${boksOrigin}/search` },
};

export default function SearchPage() {
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="search" />
    </BoksErrorBoundary>
  );
}
