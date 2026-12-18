import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "./boks-client";
import { arrivalFromSearch } from "@/lib/boks/reader-arrival";

/**
 * tryboks.com: the home page (redesign v130, 2026-12-16). The feed moved to
 * `/feed`.
 *
 * Links sent before still arrive here as `/?bok=<id>`, `/?author=` and
 * `/?reader=`: a bok opens in the feed, a page over the home page, each from
 * the first paint (`lib/boks/reader-arrival.ts`), as at their own addresses.
 */
type SearchParams = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams?: Promise<SearchParams> }) {
  const arrival = arrivalFromSearch((await searchParams) ?? {});
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView={arrival?.kind === "bok" ? "feed" : "home"} arrival={arrival} />
    </BoksErrorBoundary>
  );
}
