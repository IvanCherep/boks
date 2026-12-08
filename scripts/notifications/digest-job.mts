/**
 * The daily letter's sender (docs/notifications.md). Bundled by the release
 * into the mailer's folder (`/mailer/digest.mjs`) and run there by
 * deploy/ops/digest.sh, where the Resend key already lives:
 *
 *   batch JSON (boks_notification_digest_batch) on stdin
 *   -> one letter per person -> {"sent":[{userId,providerId}],"failed":n} on stdout
 *
 * Never logs an address, a comment or a token: only counts and masked ids.
 */
import { buildDigest, type DigestRecipient } from "@/lib/boks/notifications/digest";
import { digestIsEmpty, renderDigestEmail } from "@/lib/boks/notifications/digest-email";
import { notificationLinks } from "@/lib/boks/notifications/links";
import { sendLetter } from "@/lib/boks/notifications/resend";

const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) throw new Error("RESEND_API_KEY is required");
const siteUrl = process.env.SITE_URL ?? "https://tryboks.com";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const batch = JSON.parse(input || "[]") as DigestRecipient[];
const day = new Date();
const sent: { userId: string; providerId: string }[] = [];
let failed = 0;

for (const recipient of batch) {
  const digest = buildDigest(recipient);
  if (digestIsEmpty(digest)) continue;
  const links = notificationLinks(siteUrl, recipient.token);
  const letter = renderDigestEmail(digest, { ...links, day, language: recipient.language === "en" ? "en" : "ru" });
  try {
    const providerId = await sendLetter(apiKey, {
      to: recipient.email,
      subject: letter.subject,
      html: letter.html,
      text: letter.text,
      unsubscribeUrl: links.unsubscribeUrl(digest.author.length ? "author" : "reader"),
    });
    sent.push({ userId: recipient.userId, providerId });
  } catch (error) {
    failed += 1;
    console.error(JSON.stringify({ event: "digest_failed", user: recipient.userId.slice(0, 8), error: String((error as Error).message).slice(0, 200) }));
  }
  // Resend allows a few requests a second.
  await new Promise((resolve) => setTimeout(resolve, 600));
}

console.error(JSON.stringify({ event: "digest_done", candidates: batch.length, sent: sent.length, failed }));
console.log(JSON.stringify({ sent, failed }));
