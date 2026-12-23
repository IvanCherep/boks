import { loadAuthorCard } from "@/lib/boks/author-card/load";
import { cardImage } from "@/lib/boks/author-card/card-image";
import { cardImageDesign, cardImageLanguage } from "@/lib/boks/author-card/model";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { cardWords } from "@/components/boks/author-card/words";

export const dynamic = "force-dynamic";

/** A визитка's link picture, 1200x630 JPEG (`lib/boks/author-card/card-image.tsx`), in the page's language (`cardImagePath`). */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const card = await loadAuthorCard(String(handle));
  if (!card) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  const search = new URL(request.url).searchParams;
  const language = cardImageLanguage(search);
  try {
    const bytes = await cardImage(
      { name: card.name ? authorNameIn(language, card.name) : `@${card.handle}`, handle: card.handle, role: cardWords[language].role, design: cardImageDesign(search) ?? card.design },
      request
    );
    return new Response(bytes, {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(bytes.byteLength),
        // The address carries the name's version (`?v=`); a renamed author is drawn again at a new address.
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Author card picture failed", error);
    return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  }
}
