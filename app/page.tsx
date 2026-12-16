import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { ReaderFeed } from "./boks-client";

/**
 * tryboks.com: the home page (redesign v130, 2026-12-16). The feed moved to
 * `/feed`.
 *
 * A shared bok still arrives here as `/?bok=<id>` (`/b/<id>` hands it over,
 * and links already sent say so): it opens in the feed, as it always has.
 * Every other parameter (an author, a reader's page, the letters' settings)
 * opens over the home page.
 */
type SearchParams = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams?: Promise<SearchParams> }) {
  const params = (await searchParams) ?? {};
  const view = params.bok ? "feed" : "home";
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView={view} />
    </BoksErrorBoundary>
  );
}
