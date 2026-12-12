import type { Metadata } from "next";
import { headers } from "next/headers";
import { boksOrigin } from "@/app/layout";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { ClassicsLanding } from "./classics-landing";
import { classicRecordings } from "./recordings";
import { classicsWords } from "./words";
import "./classics.css";

export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  // The Telegram preview relay forwards the bot identity without a device language.
  const acceptLanguage = request.get("accept-language")
    || (/TelegramBot/i.test(request.get("user-agent") ?? "") ? "ru" : null);
  const language = uiLanguageFromRequest(request.get("cookie"), acceptLanguage);
  const w = classicsWords[language];
  const url = boksOrigin + "/classics";
  const image = boksOrigin + "/classics/voices-share.jpg";
  return {
    title: w.pageTitle,
    description: w.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "boks", locale: language === "ru" ? "ru_RU" : "en_US",
      url, title: w.pageTitle, description: w.description,
      images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: w.shareAlt }],
    },
    twitter: { card: "summary_large_image", title: w.pageTitle, description: w.description, images: [image] },
  };
}

export default async function ClassicsPage() {
  return <ClassicsLanding recordings={await classicRecordings()} />;
}
