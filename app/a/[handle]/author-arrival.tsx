import { preload } from "react-dom";
import { ReaderFeed } from "@/app/boks-client";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { velvetUrl } from "@/components/boks/author-stage/curtain-gl";
import { loadAuthorPageIdentityForArrival } from "@/lib/boks/author-preview";
import { stageOpenBootScript } from "@/lib/boks/author-books/stage-return";

/**
 * The reader, opened on an author's page: `/@handle`, its aliases
 * (`/veroslov`) and the old `/?author=`. The name and photo come with the
 * HTML; closing the page shows the home page, whose shelf is read by then
 * but drawn only then: its covers are not loaded under the author's page.
 */
export async function AuthorArrival({ handle }: { handle: string }) {
  const page = await loadAuthorPageIdentityForArrival(handle);
  // Named only in the CSS, it came after the photo it should cover.
  preload(velvetUrl, { as: "image" });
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
