/**
 * Referral links: every link a signed-in reader shares says whose it is.
 *
 * The link carries `?s=<token>`, where the token is base64url JSON:
 * `{"r":"k7x9p2qa","v":1}`. `r` is the reader's referral code
 * (`get_my_referral_code`), `v` the format; anything else in the object is
 * metadata kept with the visit as it came (`record_reader_referral_visit`
 * stores it, minus `r`), so a future link can say more without a new format.
 *
 * It is not a secret and not a signature: it names a code, and the database
 * decides what a visit by it is worth (once per device, never the referrer's
 * own). The code is remembered on this device (`rememberReferralCode`) so
 * `bokShareUrl` and `authorShareUrl` add it to every link without each share
 * button knowing about it.
 */

export const referralParam = "s";
const codeShape = /^[a-z0-9]{8}$/;
const storageKey = "boks-referral-code";
const tokenLimit = 400;

export type ReferralPayload = { r: string; v?: number } & Record<string, string | number | boolean>;

function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string) {
  const base64 = token.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

export function isReferralCode(value: unknown): value is string {
  return typeof value === "string" && codeShape.test(value);
}

/** The token for a code, with any extra metadata. */
export function encodeReferral(code: string, meta: Record<string, string | number | boolean> = {}) {
  return toBase64Url(JSON.stringify({ ...meta, r: code, v: 1 }));
}

/** What a token says, or null for anything that is not a well-formed one. */
export function decodeReferral(token: string | null | undefined): ReferralPayload | null {
  if (!token || token.length > tokenLimit || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const value: unknown = JSON.parse(fromBase64Url(token));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const payload = value as Record<string, unknown>;
    if (!isReferralCode(payload.r)) return null;
    const clean: ReferralPayload = { r: payload.r };
    for (const [key, item] of Object.entries(payload)) {
      if (key === "r" || !/^[a-z][a-z0-9_]{0,15}$/i.test(key)) continue;
      if (typeof item === "string" && item.length <= 80) clean[key] = item;
      else if (typeof item === "number" && Number.isFinite(item)) clean[key] = item;
      else if (typeof item === "boolean") clean[key] = item;
    }
    return clean;
  } catch {
    return null;
  }
}

/** The link with the reader's token on it (replacing any token already there). */
export function withReferral(url: string, code: string | null | undefined) {
  if (!isReferralCode(code)) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set(referralParam, encodeReferral(code));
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
