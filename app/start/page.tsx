import type { Metadata } from "next";
import { headers } from "next/headers";
import { preload } from "react-dom";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { defineMessages } from "@/lib/i18n/messages";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { tourMedia } from "@/lib/boks/onboarding/tour-media";
import { startPath } from "@/lib/boks/reader-address";
import { ReaderFeed } from "./start-client";

const words = defineMessages({
  title: "Discover boks",
  description: "Poems and stories read by the people who wrote them. Hear three authors and see how boks works.",
}, { ru: {
  title: "Знакомство с boks",
  description: "Стихи и рассказы, которые читают сами авторы. Послушайте троих и посмотрите, как всё устроено.",
} });

export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  // Preview bots, and the Telegram relay, name no language: the links are shared in Russian first.
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language") || "ru");
  const { title, description } = words[language];
  const url = boksOrigin + startPath;
  // The designer's «Приглашаем почитать в boks.» for Влад Маленко's publication (2026-12-28), 3:2 whole:
  // a new name, as Telegram keeps a picture by its address (the old start-share.jpg stays for a way back).
  const image = `${boksOrigin}/voices/start-share-malenko.jpg`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "boks", locale: language === "ru" ? "ru_RU" : "en_US", url, title, description,
      images: [{ url: image, width: 1200, height: 800, type: "image/jpeg", alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** The introduction to boks at an address to share, over the home page (docs/onboarding.md). */
export default function StartPage() {
  // The first scene's picture, asked for with the page rather than after its scripts.
  preload(tourMedia("start.jpg"), { as: "image", fetchPriority: "high" });
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="home" arrival={{ kind: "introduction" }} />
    </BoksErrorBoundary>
  );
}
