import { describe, expect, it } from "vitest";
import { arrivalFromSearch } from "@/lib/boks/reader-arrival";

describe("what an address of the home page opens", () => {
  it("opens what links sent before name", () => {
    expect(arrivalFromSearch({ bok: "99ee280f-faf5-4026-99fc-9cbec9d79a2a", from: "share" })).toEqual({ kind: "bok", id: "99ee280f-faf5-4026-99fc-9cbec9d79a2a" });
    expect(arrivalFromSearch({ author: "@Prokhorov", s: "k7x9p2qa" })).toEqual({ kind: "author", handle: "prokhorov" });
    expect(arrivalFromSearch({ reader: "anna" })).toEqual({ kind: "reader", handle: "anna" });
  });

  it("waits for the account behind a letter's links", () => {
    expect(arrivalFromSearch({ settings: "notifications" })).toEqual({ kind: "account" });
    expect(arrivalFromSearch({ cabinet: "me" })).toEqual({ kind: "account" });
  });

  it("is the home page itself otherwise", () => {
    expect(arrivalFromSearch({})).toBeNull();
    expect(arrivalFromSearch({ link: "msu", settings: "typography", author: "", utm_source: "tg" })).toBeNull();
    expect(arrivalFromSearch({ author: ["blok", "bely"] })).toEqual({ kind: "author", handle: "blok" });
  });
});
