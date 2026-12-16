/**
 * Sends one platform-news letter to a list, inside the mailer container
 * (which holds RESEND_API_KEY). The list comes on stdin as JSON lines
 * {"userId","email","token","language"}; each result goes to stdout as a JSON line
 * {"userId","ok","id"|"error"|"skipped"}, which ops records in notification_sends.
 *
 * A letter is written per language. `language` is the person's interface
 * language (`user_profiles.ui_language`; missing means Russian). Someone whose
 * language the letter has no version in is skipped, not sent the other one.
 *
 *   ... | node send-news.mjs reader-cabinet-2026-12
 */
import { createInterface } from "node:readline";
import { sendLetter, type InlinePicture } from "@/lib/boks/notifications/resend";
import { readerCabinetLetter } from "./letters/reader-cabinet-2026-12.mjs";
import { zebraePromoLetter } from "./letters/zebrae-promo-2026-12.mjs";

type Build = (token: string) => { subject: string; html: string; text: string; unsubscribeUrl: string; inline?: InlinePicture[] };

const letters: Record<string, Partial<Record<"ru" | "en", Build>>> = {
  "reader-cabinet-2026-12": { ru: readerCabinetLetter },
  "zebrae-promo-2026-12": { ru: zebraePromoLetter },
};

const versions = letters[process.argv[2] ?? ""];
if (!versions) throw new Error(`unknown letter: ${process.argv[2]}`);
const key = process.env.RESEND_API_KEY;
if (!key) throw new Error("RESEND_API_KEY is not set");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  const { userId, email, token, language } = JSON.parse(line) as { userId: string; email: string; token: string; language?: string | null };
  const build = versions[language === "en" ? "en" : "ru"];
  if (!build) {
    console.log(JSON.stringify({ userId, ok: false, skipped: `no ${language} version` }));
    continue;
  }
  const letter = build(token);
  try {
    const id = await sendLetter(key, { to: email, subject: letter.subject, html: letter.html, text: letter.text, unsubscribeUrl: letter.unsubscribeUrl, inline: letter.inline });
    console.log(JSON.stringify({ userId, ok: true, id }));
  } catch (error) {
    console.log(JSON.stringify({ userId, ok: false, error: String((error as Error).message).slice(0, 300) }));
  }
  await pause(700); // Resend's rate limit
}
