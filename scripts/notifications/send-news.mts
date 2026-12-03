/**
 * Sends one platform-news letter to a list, inside the mailer container
 * (which holds RESEND_API_KEY). The list comes on stdin as JSON lines
 * {"userId","email","token"}; each result goes to stdout as a JSON line
 * {"userId","ok","id"|"error"}, which ops records in notification_sends.
 *
 *   ... | node send-news.mjs reader-cabinet-2026-12
 */
import { createInterface } from "node:readline";
import { sendLetter } from "@/lib/boks/notifications/resend";
import { readerCabinetLetter } from "./letters/reader-cabinet-2026-12.mjs";

const letters: Record<string, (token: string) => ReturnType<typeof readerCabinetLetter>> = {
  "reader-cabinet-2026-12": readerCabinetLetter,
};

const build = letters[process.argv[2] ?? ""];
if (!build) throw new Error(`unknown letter: ${process.argv[2]}`);
const key = process.env.RESEND_API_KEY;
if (!key) throw new Error("RESEND_API_KEY is not set");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  const { userId, email, token } = JSON.parse(line) as { userId: string; email: string; token: string };
  const letter = build(token);
  try {
    const id = await sendLetter(key, { to: email, subject: letter.subject, html: letter.html, text: letter.text, unsubscribeUrl: letter.unsubscribeUrl });
    console.log(JSON.stringify({ userId, ok: true, id }));
  } catch (error) {
    console.log(JSON.stringify({ userId, ok: false, error: String((error as Error).message).slice(0, 300) }));
  }
  await pause(700); // Resend's rate limit
}
