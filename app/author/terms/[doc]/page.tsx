import type { Metadata } from "next";
import { headers } from "next/headers";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { termsDocumentMetadata } from "@/components/boks/author-terms/terms-titles";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { AuthorTermsPage } from "../../../boks-client";

/**
 * A document for authors in the edition in force: `/author/terms/offer`,
 * `/author/terms/processing`, `/author/terms/distribution`, and the Privacy
 * policy of /privacy in the same frame, `/author/terms/privacy`
 * (`docs/author-agreements.md`). The text comes from the stored edition.
 */
type RouteParams = { doc: string };

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const { doc } = await params;
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language"));
  return termsDocumentMetadata(String(doc ?? ""), language);
}

export default async function AuthorTermsRoute({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const { doc } = await params;
  return (
    <BoksErrorBoundary>
      <AuthorTermsPage slug={String(doc ?? "")} />
    </BoksErrorBoundary>
  );
}
