import type { Metadata } from "next";
import { headers } from "next/headers";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { termsEditionMetadata } from "@/components/boks/author-terms/terms-titles";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { AuthorTermsPage } from "../../../../boks-client";

/** One edition of a document for authors, for good: `/author/terms/offer/2026-11-23`. */
type RouteParams = { doc: string; version: string };

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const { doc, version } = await params;
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language"));
  return termsEditionMetadata(String(doc ?? ""), decodeURIComponent(String(version ?? "")), language);
}

export default async function AuthorTermsEditionRoute({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const { doc, version } = await params;
  return (
    <BoksErrorBoundary>
      <AuthorTermsPage slug={String(doc ?? "")} version={decodeURIComponent(String(version ?? ""))} />
    </BoksErrorBoundary>
  );
}
