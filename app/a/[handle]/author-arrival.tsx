import { ReaderFeed } from "@/app/boks-client";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { loadAuthorPageIdentityForArrival } from "@/lib/boks/author-preview";
import { stageOpenBootScript } from "@/lib/boks/author-books/stage-return";

/**
 * The reader, opened on an author's page: `/@handle`, its aliases
 * (`/veroslov`) and the old `/?author=`. The name and photo come with the
 * HTML; closing the page shows the home page, which is already under it.
 */
export async function AuthorArrival({ handle }: { handle: string }) {
  const page = await loadAuthorPageIdentityForArrival(handle);
  return (
    <>
      {/* Back from the author's books the curtain stands open from the first paint. */}
      <script dangerouslySetInnerHTML={{ __html: stageOpenBootScript }} />
      <BoksErrorBoundary v44>
        <ReaderFeed initialView="home" arrival={{ kind: "author", handle, page }} />
      </BoksErrorBoundary>
    </>
  );
}
