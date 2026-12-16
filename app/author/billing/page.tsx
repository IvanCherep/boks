import type { Metadata } from "next";
import { headers } from "next/headers";
import { defineMessages } from "@/lib/i18n/messages";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { AuthorShell, AuthorBilling } from "../../author-client";

const titles = defineMessages({ title: "Contract and payments · boks" }, { ru: { title: "Договор и оплаты · boks" } });

/** «Договор и оплаты»: the author's contract, payments and documents (docs/author-agreements.md). Never indexed. The title follows the request's interface language, as the root layout does. */
export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language"));
  return {
    title: titles[language].title,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  };
}

export default function AuthorBillingRoute() {
  return (
    <BoksErrorBoundary>
      <AuthorShell section="billing">
        <AuthorBilling />
      </AuthorShell>
    </BoksErrorBoundary>
  );
}
