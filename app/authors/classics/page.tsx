import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "../../boks-client";

/** The classic poets, by portrait. The same reader as `/`, opened on this page; `/classics` is their landing. */
export const metadata: Metadata = {
  title: "Классики · boks",
  alternates: { canonical: `${boksOrigin}/authors/classics` },
};

export default function ClassicsPage() {
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="classics" />
    </BoksErrorBoundary>
  );
}
