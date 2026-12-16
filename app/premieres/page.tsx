import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "../boks-client";

/** The premieres, new Series by week. The same reader as `/`, opened on this page. */
export const metadata: Metadata = {
  title: "Премьеры · boks",
  alternates: { canonical: `${boksOrigin}/premieres` },
};

export default function PremieresPage() {
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="premieres" />
    </BoksErrorBoundary>
  );
}
