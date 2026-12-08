import type { Metadata } from "next";
import { headers } from "next/headers";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { termsIndexMetadata } from "@/components/boks/author-terms/terms-titles";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { AuthorTermsIndex } from "../../boks-client";

/** The documents for authors: the offer and the two consents, each edition at its own address. The title follows the request's interface language. */
export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language"));
  return termsIndexMetadata(language);
}

export default function AuthorTermsIndexRoute() {
  return (
    <BoksErrorBoundary>
      <AuthorTermsIndex />
    </BoksErrorBoundary>
  );
}
