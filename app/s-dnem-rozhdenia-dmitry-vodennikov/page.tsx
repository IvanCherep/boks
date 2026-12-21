import type { Metadata } from "next";
import { AuthorArrival } from "@/app/a/[handle]/author-arrival";
import { ReaderFeed } from "@/app/boks-client";
import { boksOrigin } from "@/app/layout";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { birthday, isBirthday } from "@/components/boks/home/birthday";
import { birthdayPath } from "@/lib/boks/reader-address";

const title = "Дмитрий Воденников. С днём рождения!";
const description = "Четыре работы, которые читает сам автор.";
const url = boksOrigin + birthdayPath;
const image = `${boksOrigin}/home/vodennikov/share.jpg`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    type: "website", siteName: "boks", locale: "ru_RU", url, title, description,
    images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: title }],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

// Which page it opens depends on the day: asked on every request.
export const dynamic = "force-dynamic";

/**
 * The birthday's address to share: the home page with the scene while the day
 * lasts (`birthday.ts`), the author's own page before and after it, so a link
 * in an old post still leads to him.
 */
export default function BirthdayPage() {
  if (!isBirthday()) return <AuthorArrival handle={birthday.handle} />;
  return (
    <BoksErrorBoundary v44>
      <ReaderFeed initialView="home" />
    </BoksErrorBoundary>
  );
}
