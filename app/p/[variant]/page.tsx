import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { BokArrival } from "../../b/[id]/bok-arrival";
import { AuthorArrival } from "../../a/[handle]/author-arrival";
import { BooksBrowser } from "@/components/boks/author-books/book-pages";
import { loadAuthorBooks } from "@/lib/boks/author-books/load";
import { booksPath } from "@/lib/boks/author-books/model";
import "@/app/author-books.css";
import { OgVideo } from "@/components/boks/og-video";
import { previewLabAuthor, previewLabFilePath, previewLabVariant } from "@/lib/boks/preview-lab";

/**
 * Preview lab (temporary): `/p/<slug>` previews in messengers with its own
 * card (`lib/boks/preview-lab.ts`). It opens Алексей Прохоров's page, or, for
 * a variant tied to a bok, that bok in the reader, the way `/b/<id>` does,
 * or for a shelf variant his printed books.
 * Hidden: listed only in Studio, never indexed.
 */
type RouteParams = { variant: string };

const authorTitle = "Алексей Прохоров · boks";
const shelfTitle = "Алексей Прохоров · Книги";
const authorDescription =
  "Стихи из «Верослова» в новом формате: поэт читает сам, а картины и слова оживают в такт голосу. Послушайте на boks.";
const robots = { index: false, follow: false, googleBot: { index: false, follow: false } };

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const { variant: slug } = await params;
  const variant = previewLabVariant(String(slug ?? "").toLowerCase());
  const imagePath = variant ? previewLabFilePath(variant.image.file) : null;
  if (!variant || !imagePath) return { title: "boks", robots };

  const url = `${boksOrigin}/p/${variant.slug}`;
  const image = `${boksOrigin}${imagePath}`;
  const videoPath = variant.video ? previewLabFilePath(variant.video.file) : null;
  const title = variant.bok?.title ?? (variant.shelf ? shelfTitle : authorTitle);
  // A shelf previews with who and what only, as `/@<handle>/books` does.
  const description = variant.shelf ? null : (variant.bok?.description ?? authorDescription);
  return {
    title,
    description,
    robots,
    alternates: { canonical: url },
    openGraph: {
      // A shelf as a book's page: Telegram plays the loop of an `article`.
      type: variant.shelf ? "article" : videoPath ? "video.other" : variant.bok ? "article" : "profile",
      siteName: "boks",
      locale: variant.bok?.locale ?? "ru_RU",
      url,
      title,
      ...(description ? { description } : {}),
      images: [{ url: image, width: variant.image.width, height: variant.image.height, type: variant.image.type, alt: title }],
    },
    twitter: { card: "summary_large_image", title, ...(description ? { description } : {}), images: [image] },
  };
}

export default async function PreviewLabPage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const { variant: slug } = await params;
  const variant = previewLabVariant(String(slug ?? "").toLowerCase());
  const videoPath = variant?.video ? previewLabFilePath(variant.video.file) : null;
  const shelf = variant?.shelf ? await loadAuthorBooks(previewLabAuthor) : null;
  return (
    <>
      {variant?.video && videoPath && <OgVideo url={`${boksOrigin}${videoPath}`} width={variant.video.width} height={variant.video.height} />}
      {variant?.bok ? (
        <BokArrival id={variant.bok.id} />
      ) : shelf ? (
        <BooksBrowser initial={{ kind: "shelf", path: booksPath(shelf.handle), handle: shelf.handle, data: shelf }} />
      ) : (
        <AuthorArrival handle={previewLabAuthor} />
      )}
    </>
  );
}
