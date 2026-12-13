import { loadBokForShare } from "@/lib/boks/share-preview";
import { curtainCardFor } from "@/lib/boks/curtain";
import { curtainSources, streamStoredLoop } from "@/lib/boks/curtain-loop";

/**
 * A published bok's curtain loop, 960x504 MP4, for og:video. Made by the
 * server job (`deploy/curtain/`) and stored privately, named by the card's
 * key; served only after the publication check, so a hidden bok's loop is
 * never given out. A Series piece's loop made before publication
 * (`curtain/prepared/`) stands in until the bok has its own. Neither yet: 404,
 * and the page then offers the poster alone.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bok = await loadBokForShare(id);
  return streamStoredLoop(bok ? curtainSources(curtainCardFor(bok)) : [], request);
}
