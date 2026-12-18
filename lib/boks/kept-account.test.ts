import { describe, expect, it } from "vitest";
import { browserKeepsAccount } from "@/lib/boks/kept-account";

function storage(items: Record<string, string>) {
  const keys = Object.keys(items);
  return { length: keys.length, key: (index: number) => keys[index] ?? null, getItem: (key: string) => items[key] ?? null };
}
const session = (user: object) => JSON.stringify({ access_token: "x", user });

describe("whether the browser keeps an account", () => {
  it("knows a guest at once", () => {
    expect(browserKeepsAccount(storage({}))).toBe(false);
    expect(browserKeepsAccount(storage({ "boks-theme": "dark", "sb-tryboks-auth-token-code-verifier": "\"abc\"" }))).toBe(false);
    expect(browserKeepsAccount(storage({ "sb-tryboks-auth-token": session({ id: "1", is_anonymous: true }) }))).toBe(false);
  });

  it("waits for an account, also one stored under the old name", () => {
    expect(browserKeepsAccount(storage({ "sb-tryboks-auth-token": session({ id: "1", is_anonymous: false }) }))).toBe(true);
    expect(browserKeepsAccount(storage({ "sb-vcmrvnihbptostnzaean-auth-token": session({ id: "1" }) }))).toBe(true);
  });

  it("does not guess when it cannot read", () => {
    expect(browserKeepsAccount(storage({ "sb-tryboks-auth-token": "{broken" }))).toBe(true);
    expect(browserKeepsAccount({ length: 1, key: () => { throw new Error("blocked"); }, getItem: () => null })).toBe(true);
  });
});
