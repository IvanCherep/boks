/**
 * Referral links: every link a signed-in reader shares says whose it is.
 *
 * The link carries `?s=<code>` or `?s=<code>.<share>` (ADR 0018):
 *
 * - `code`, 8 of `[a-z0-9]`: the reader's referral code (`get_my_referral_code`),
 *   the same for the life of the account.
 * - `share`, 6-12 of `[a-z0-9]`, optional: one press of a share button. What
 *   that share was (channel, bok, card) is stored under this id on the server
 *   (`register_reader_share`), never in the link.
 *
 * This shape is a promise: every link already sent must keep working. Rules
 * for changing it, enforced by `referral.test.ts` (every shape ever issued is
 * listed there and must keep decoding to the same code):
 *
 * 1. The parameter stays `s`. The code stays first, before any dot.
 * 2. A new field is a new dot-separated part after the existing ones. Readers
 *    that do not know it ignore it and still credit the code.
 * 3. A part never changes meaning once issued. Metadata goes on the server,
 *    keyed by the share id, not into the link.
 * 4. Anything that does not parse is ignored silently: the bok, page or
 *    reader behind the link opens just the same.
 *
 * It is not a secret and not a signature: the database decides what a visit
 * is worth (once per device, never the referrer's own, with daily limits).
 * The code is remembered on this device (`rememberReferralCode`) so
 * `bokShareUrl` and `authorShareUrl` add it to every link without each share
 * button knowing about it.
 */

export const referralParam = "s";
const codeShape = /^[a-z0-9]{8}$/;
const shareShape = /^[a-z0-9]{6,12}$/;
const storageKey = "boks-referral-code";
const valueLimit = 120;

export type Referral = { code: string; shareId: string | null };

export function isReferralCode(value: unknown): value is string {
  return typeof value === "string" && codeShape.test(value);
}

export function isShareId(value: unknown): value is string {
  return typeof value === "string" && shareShape.test(value);
}

/** The `s` value for a code and, when the link comes from one press of a share button, its id. */
export function encodeReferral(code: string, shareId?: string | null) {
  return isShareId(shareId) ? `${code}.${shareId}` : code;
}

/** What an `s` value says, or null when it does not name a code. Later parts it does not know are ignored. */
export function decodeReferral(value: string | null | undefined): Referral | null {
  if (!value || value.length > valueLimit) return null;
  const [code, share] = value.trim().toLowerCase().split(".");
  if (!isReferralCode(code)) return null;
  return { code, shareId: isShareId(share) ? share : null };
}

/** A fresh id for one press of a share button: 8 random characters. */
export function newShareId() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

/** The link with the reader's referral on it (replacing any already there). */
export function withReferral(url: string, code: string | null | undefined, shareId?: string | null) {
  if (!isReferralCode(code)) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set(referralParam, encodeReferral(code, shareId));
    return parsed.href;
  } catch {
    return url;
  }
}

let remembered: string | null | undefined;

/** This device's signed-in reader's code; null when signed out or not known yet. */
export function rememberedReferralCode(): string | null {
  if (typeof window === "undefined") return null;
  if (remembered === undefined) {
    try {
      const stored = window.localStorage.getItem(storageKey);
      remembered = isReferralCode(stored) ? stored : null;
    } catch {
      remembered = null;
    }
  }
  return remembered;
}

/** Set when an account's code is known, cleared (null) on signing out. */
export function rememberReferralCode(code: string | null) {
  remembered = isReferralCode(code) ? code : null;
  if (typeof window === "undefined") return;
  try {
    if (remembered) window.localStorage.setItem(storageKey, remembered);
    else window.localStorage.removeItem(storageKey);
  } catch {
    // Without storage the code lives for this page load; links still carry it.
  }
}
