import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeReferral, encodeReferral, newShareId, rememberReferralCode, withReferral } from "./referral";
import { authorShareUrl, bokShareUrl } from "./share-link";
import { sharedBokForwardedKeys, sharedBokTarget } from "./shared-bok-redirect";

describe("referral links", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) } });
  });
  afterEach(() => {
    rememberReferralCode(null);
    vi.unstubAllGlobals();
  });

  // Every shape of `s` ever issued, and what it must keep meaning. Never
  // remove or change a row: links with these shapes are out in the world.
  // Add a row when a new shape is issued (ADR 0018, referral.ts rules).
  const issued: [string, string, { code: string; shareId: string | null }][] = [
    ["2026-12 code only", "k7x9p2qa", { code: "k7x9p2qa", shareId: null }],
    ["2026-12 code and share", "k7x9p2qa.f3k9m2", { code: "k7x9p2qa", shareId: "f3k9m2" }],
  ];
  it.each(issued)("keeps reading the %s shape", (_name, value, expected) => {
    expect(decodeReferral(value)).toEqual(expected);
  });

  it("reads a later shape it does not know yet by its code", () => {
    expect(decodeReferral("k7x9p2qa.f3k9m2.x1.whatever")).toEqual({ code: "k7x9p2qa", shareId: "f3k9m2" });
    expect(decodeReferral("k7x9p2qa..x1")).toEqual({ code: "k7x9p2qa", shareId: null });
    expect(decodeReferral("K7X9P2QA")).toEqual({ code: "k7x9p2qa", shareId: null });
  });

  it("writes the shapes it reads", () => {
    expect(encodeReferral("k7x9p2qa")).toBe("k7x9p2qa");
    expect(encodeReferral("k7x9p2qa", "f3k9m2")).toBe("k7x9p2qa.f3k9m2");
    expect(encodeReferral("k7x9p2qa", "bad id!")).toBe("k7x9p2qa");
    const id = newShareId();
    expect(id).toMatch(/^[a-z0-9]{8}$/);
    expect(decodeReferral(encodeReferral("k7x9p2qa", id))).toEqual({ code: "k7x9p2qa", shareId: id });
  });

  it("ignores anything that does not name a code", () => {
    for (const value of [null, undefined, "", "%%%", "short", "k7x9p2q", "k7x9p2qa1", ".k7x9p2qa", "a".repeat(500), "eyJyIjoiazd4OXAycWEifQ"]) {
      expect(decodeReferral(value)).toBeNull();
    }
  });

  it("is added to every share link once the reader's code is known, and taken off on signing out", () => {
    expect(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com")).toBe("https://go.tryboks.com/b/neznakomka");
    rememberReferralCode("k7x9p2qa");
    const bok = new URL(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com"));
    expect(decodeReferral(bok.searchParams.get("s"))?.code).toBe("k7x9p2qa");
    expect(decodeReferral(new URL(authorShareUrl("@blok", "https://tryboks.com")).searchParams.get("s"))?.code).toBe("k7x9p2qa");
    expect(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com", { referral: false })).toBe("https://go.tryboks.com/b/neznakomka");
    rememberReferralCode(null);
    expect(bokShareUrl({ id: "1", slug: "neznakomka" }, "https://tryboks.com")).toBe("https://go.tryboks.com/b/neznakomka");
  });

  it("puts the share id on the link when there is one", () => {
    const url = new URL(withReferral("https://go.tryboks.com/b/x", "k7x9p2qa", "f3k9m2"));
    expect(url.searchParams.get("s")).toBe("k7x9p2qa.f3k9m2");
  });

  it("replaces a token already on the link rather than stacking a second", () => {
    const url = withReferral(withReferral("https://go.tryboks.com/b/x?line=ab", "aaaaaaaa"), "bbbbbbbb");
    const parsed = new URL(url);
    expect(parsed.searchParams.getAll("s")).toHaveLength(1);
    expect(decodeReferral(parsed.searchParams.get("s"))?.code).toBe("bbbbbbbb");
    expect(parsed.searchParams.get("line")).toBe("ab");
  });

  it("stays on a shared bok's link", () => {
    expect(sharedBokForwardedKeys).toContain("s");
    expect(sharedBokTarget({ id: "neznakomka", search: "?s=k7x9p2qa", referrer: "", hostname: "tryboks.com" })).toContain("s=k7x9p2qa");
  });
});
