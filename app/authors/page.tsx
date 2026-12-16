import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "../boks-client";

/** Every author with Series on boks. The same reader as `/`, opened on this page. */
export const metadata: Metadata = {
  title: "Авторы · boks",
  alternates: { canonical: `${boksOrigin}/authors` },
};

export default function AuthorsPage() {
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="authors" />
    </BoksErrorBoundary>
  );
}
