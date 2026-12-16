import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "../boks-client";

/** The feed, one bok after another, at an address of its own since the home page took `/`. */
export const metadata: Metadata = {
  title: "boks",
  alternates: { canonical: `${boksOrigin}/feed` },
};

export default function FeedPage() {
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="feed" />
    </BoksErrorBoundary>
  );
}
