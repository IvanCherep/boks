import type { Metadata } from "next";
import { headers } from "next/headers";
import { defineMessages } from "@/lib/i18n/messages";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { AuthorShell, EditorialPage } from "../../author-client";

const titles = defineMessages({ title: "Editorial chat · boks" }, { ru: { title: "Чат с редакцией · boks" } });

/** «Чат с редакцией»: the author's conversation with the team, one thread per bok (`#thread/<id>`). Never indexed. */
export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language"));
  return {
    title: titles[language].title,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  };
}

export default function AuthorChatRoute() {
  return (
    <BoksErrorBoundary>
      <AuthorShell section="editorial" requireAuthor>
        <EditorialPage />
      </AuthorShell>
    </BoksErrorBoundary>
  );
}
