import type { Metadata } from "next";
import { headers } from "next/headers";
import { boksOrigin } from "@/app/layout";
import { loadAuthorCard } from "@/lib/boks/author-card/load";
import { cardImageKey, cardImagePath, cardPath, pinnedDesign } from "@/lib/boks/author-card/model";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { AuthorCardPage } from "@/components/boks/author-card/card-page";
import { cardWords } from "@/components/boks/author-card/words";
import "@/app/card-print.css";
import "@/app/author-card.css";

/**
 * An author's визитка, `/@<handle>/card` (served as `/a/<handle>/card`,
 * `proxy.ts`). Rendered on the server, whole on first paint; a messenger
 * previews it with the card itself, drawn (`card.jpg`).
 */
type RouteParams = { handle: string };
type Search = { design?: string | string[] };
type Props = { params: RouteParams | Promise<RouteParams>; searchParams?: Search | Promise<Search> };

async function handleFrom(params: RouteParams | Promise<RouteParams>) {
  let handle = String((await params)?.handle ?? "");
  try {
    handle = decodeURIComponent(handle);
  } catch {
    // Read as it is.
  }
  return handle.replace(/^@+/, "").toLowerCase();
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const handle = await handleFrom(params);
  const card = await loadAuthorCard(handle);
  if (!card) return { title: "boks", robots: { index: false, follow: true } };
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language") || "ru");
  const w = cardWords[language];
  const url = `${boksOrigin}${cardPath(card.handle)}`;
  const name = card.name ? authorNameIn(language, card.name) : `@${card.handle}`;
  const title = `${name} · ${w.card}`;
  const image = `${boksOrigin}${cardImagePath(card.handle, cardImageKey(card), language, pinnedDesign((await searchParams)?.design) ?? card.design)}`;
  return {
    title,
    description: null,
    alternates: { canonical: url },
    // "profile", not "website": Telegram shows a large picture for it (2026-12-14).
    openGraph: { type: "profile", siteName: "boks", url, title, images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: title }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function AuthorCardRoute({ params, searchParams }: Props) {
  const handle = await handleFrom(params);
  return <AuthorCardPage card={await loadAuthorCard(handle)} pinned={pinnedDesign((await searchParams)?.design)} />;
}
