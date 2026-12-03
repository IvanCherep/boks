/**
 * Sends one letter through Resend, from the same senders as the sign-in mail
 * (deploy/mailer/server.mjs): hello@tryboks.com, then hello@tryboks.ru if
 * Resend refuses the first. Every letter carries a one-click unsubscribe
 * (RFC 8058), which large mailboxes expect from anything that is not a
 * sign-in code.
 */
export const letterSenders = ["boks <hello@tryboks.com>", "boks <hello@tryboks.ru>"] as const;
export const letterReplyTo = "support@tryboks.com";

export type OutgoingLetter = { to: string; subject: string; html: string; text: string; unsubscribeUrl: string };

async function sendOnce(apiKey: string, from: string, letter: OutgoingLetter) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [letter.to],
      reply_to: letterReplyTo,
      subject: letter.subject,
      html: letter.html,
      text: letter.text,
      headers: {
        "List-Unsubscribe": `<${letter.unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return String(((await response.json()) as { id?: string }).id ?? "");
}

/** The Resend id of the sent letter; throws when both senders were refused. */
export async function sendLetter(apiKey: string, letter: OutgoingLetter) {
  try {
    return await sendOnce(apiKey, letterSenders[0], letter);
  } catch (first) {
    try {
      return await sendOnce(apiKey, letterSenders[1], letter);
    } catch (second) {
      throw new Error(`${String((first as Error).message)} / fallback: ${String((second as Error).message)}`);
    }
  }
}
