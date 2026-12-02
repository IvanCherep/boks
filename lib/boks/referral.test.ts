import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeReferral, encodeReferral, rememberReferralCode, withReferral } from "./referral";
import { authorShareUrl, bokShareUrl } from "./share-link";
import { sharedBokForwardedKeys, sharedBokRedirectScript } from "./shared-bok-redirect";

describe("referral links", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) } });
  });
  afterEach(() => {
    rememberReferralCode(null);
    vi.unstubAllGlobals();
  });

  it("round-trips a code with metadata, url-safe", () => {
    const token = encodeReferral("k7x9p2qa", { via: "line", n: 2 });
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeReferral(token)).toEqual({ r: "k7x9p2qa", v: 1, via: "line", n: 2 });
  });

  it("ignores anything that is not a well-formed token", () => {
    const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, "");
    for (const token of [null, "", "%%%", "not-base64!", "a".repeat(500), encode([1]), encode({ r: "SHORT" }), encode({ r: "abc" }), encode("k7x9p2qa")]) {
      expect(decodeReferral(token as string | null)).toBeNull();
    }
  });

  it("drops odd metadata but keeps the code", () => {
    const token = btoa(JSON.stringify({ r: "k7x9p2qa", deep: { a: 1 }, "bad key": 1, long: "x".repeat(200), ok: true })).replace(/=+$/, "");
    expect(decodeReferral(token)).toEqual({ r: "k7x9p2qa", ok: true });
  });

  it("is added to every share link once the reader's code is known, and taken off on signing out", () => {
    expect(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com")).toBe("https://go.tryboks.com/b/neznakomka");
    rememberReferralCode("k7x9p2qa");
    const bok = new URL(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com"));
    expect(decodeReferral(bok.searchParams.get("s"))?.r).toBe("k7x9p2qa");
    expect(decodeReferral(new URL(authorShareUrl("@blok", "https://tryboks.com")).searchParams.get("s"))?.r).toBe("k7x9p2qa");
    expect(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com", { referral: false })).toBe("https://go.tryboks.com/b/neznakomka");
    rememberReferralCode(null);
    expect(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com")).toBe("https://go.tryboks.com/b/neznakomka");
  });

  it("replaces a token already on the link rather than stacking a second", () => {
    const url = withReferral(withReferral("https://go.tryboks.com/b/x?line=ab", "aaaaaaaa"), "bbbbbbbb");
    const parsed = new URL(url);
    expect(parsed.searchParams.getAll("s")).toHaveLength(1);
    expect(decodeReferral(parsed.searchParams.get("s"))?.r).toBe("bbbbbbbb");
    expect(parsed.searchParams.get("line")).toBe("ab");
  });

  it("survives the /b/ redirect", () => {
    expect(sharedBokForwardedKeys).toContain("s");
    expect(sharedBokRedirectScript("neznakomka")).toContain('"s"');
  });
});
