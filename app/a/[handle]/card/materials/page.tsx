import type { Metadata } from "next";
import { headers } from "next/headers";
import { boksOrigin } from "@/app/layout";
import { loadAuthorCardMaterials } from "@/lib/boks/author-card/load";
import { cardImageKey, cardImagePath, cardMaterialsPath } from "@/lib/boks/author-card/model";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { AuthorCardMaterialsPage } from "@/components/boks/author-card/materials-page";
import { cardWords } from "@/components/boks/author-card/words";
import "@/app/author-card.css";

/** Every material of an author's визитка, `/@<handle>/card/materials` (`proxy.ts`). */
type RouteParams = { handle: string };

async function handleFrom(params: RouteParams | Promise<RouteParams>) {
  let handle = String((await params)?.handle ?? "");
  try {
    handle = decodeURIComponent(handle);
  } catch {
    // Read as it is.
  }
  return handle.replace(/^@+/, "").toLowerCase();
}

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const handle = await handleFrom(params);
  const data = await loadAuthorCardMaterials(handle);
  if (!data) return { title: "boks", robots: { index: false, follow: true } };
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language") || "ru");
  const w = cardWords[language];
  const url = `${boksOrigin}${cardMaterialsPath(data.handle)}`;
  const name = data.name ? authorNameIn(language, data.name) : `@${data.handle}`;
  const title = `${name} · ${w.materials}`;
  const image = `${boksOrigin}${cardImagePath(data.handle, cardImageKey(data), language)}`;
  return {
    title,
    description: null,
    alternates: { canonical: url },
    openGraph: { type: "profile", siteName: "boks", url, title, images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: title }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function AuthorCardMaterialsRoute({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const handle = await handleFrom(params);
  return <AuthorCardMaterialsPage data={await loadAuthorCardMaterials(handle)} />;
}
