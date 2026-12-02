import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readerAvatars } from "./catalog";
import {
  fieldFromServerHint,
  isIncompleteProfileError,
  readerAvatarSrc,
  readerInitials,
  readerProfilePath,
  readerProfileProblem,
  readerSignature,
  tidyLine,
  tidyParagraph,
  type ReaderProfileDraft,
} from "./identity";

const draft = (patch: Partial<ReaderProfileDraft> = {}): ReaderProfileDraft => ({
  firstName: "Анна",
  lastName: "Иванова",
  place: "Казань",
  interests: "",
  avatar: null,
  ...patch,
});

describe("reader identity", () => {
  it("signs with the name, else the @handle", () => {
    expect(readerSignature({ handle: "anna", displayName: "Анна Иванова" })).toBe("Анна Иванова");
    expect(readerSignature({ handle: "@anna", displayName: "  " })).toBe("@anna");
    expect(readerSignature({ handle: null })).toBe("");
  });

  it("draws initials from the name's first two words", () => {
    expect(readerInitials({ handle: "anna", displayName: "анна иванова-петрова" })).toBe("АИ");
    expect(readerInitials({ handle: "anna", displayName: "Август" })).toBe("А");
    expect(readerInitials({ handle: "@zoe" })).toBe("Z");
  });

  it("finds the picture: a house avatar by size, an author photo by its version, else nothing", () => {
    expect(readerAvatarSrc({ handle: "anna", avatar: "cat" }, "small")).toBe("/reader-profile/avatars/cat-128.webp");
    expect(readerAvatarSrc({ handle: "anna", avatar: "cat" }, "large")).toBe("/reader-profile/avatars/cat.webp");
    expect(readerAvatarSrc({ handle: "vera", avatar: "author", photoVersion: 4 }, "small")).toBe("/a/vera/photo?v=4&s=s");
    expect(readerAvatarSrc({ handle: "vera", avatar: "author", photoVersion: null }, "small")).toBeNull();
    expect(readerAvatarSrc({ handle: "anna", avatar: "dragon" }, "small")).toBeNull();
    expect(readerAvatarSrc({ handle: "anna", avatar: null }, "large")).toBeNull();
  });

  it("addresses a reader's page by the bare, lower-case handle", () => {
    expect(readerProfilePath("@Anna_K")).toBe("/r/anna_k");
  });
});

describe("the profile form", () => {
  it("asks a reader for a first name, a last name and a place, in that order", () => {
    expect(readerProfileProblem(draft({ firstName: " " }), { isAuthor: false })).toEqual({ field: "firstName", kind: "missing" });
    expect(readerProfileProblem(draft({ lastName: "" }), { isAuthor: false })).toEqual({ field: "lastName", kind: "missing" });
    expect(readerProfileProblem(draft({ place: "" }), { isAuthor: false })).toEqual({ field: "place", kind: "missing" });
    expect(readerProfileProblem(draft(), { isAuthor: false })).toBeNull();
  });

  it("takes names as people write them, and refuses digits and symbols", () => {
    for (const name of ["Анна-Мария", "О’Коннор", "d'Artagnan", "Jean Paul", "Ёлкина"]) {
      expect(readerProfileProblem(draft({ firstName: name }), { isAuthor: false })).toBeNull();
    }
    expect(readerProfileProblem(draft({ firstName: "Анна7" }), { isAuthor: false })?.kind).toBe("letters");
    expect(readerProfileProblem(draft({ lastName: "<b>" }), { isAuthor: false })?.kind).toBe("letters");
    expect(readerProfileProblem(draft({ lastName: "я".repeat(41) }), { isAuthor: false })?.kind).toBe("length");
  });

  it("accepts a village and a region as a place", () => {
    expect(readerProfileProblem(draft({ place: "с. Кузьминское, Рязанская обл." }), { isAuthor: false })).toBeNull();
    expect(readerProfileProblem(draft({ place: "К" }), { isAuthor: false })?.kind).toBe("length");
  });

  it("lets an author leave the name and the place to their page", () => {
    expect(readerProfileProblem(draft({ firstName: "", lastName: "" }), { isAuthor: true })).toBeNull();
    expect(readerProfileProblem(draft({ firstName: "", lastName: "", place: "" }), { isAuthor: true })).toEqual({ field: "place", kind: "missing" });
  });

  it("keeps interests to 280 characters without markup", () => {
    expect(readerProfileProblem(draft({ interests: "Люблю фэнтези" }), { isAuthor: false })).toBeNull();
    expect(readerProfileProblem(draft({ interests: "а".repeat(281) }), { isAuthor: false })?.field).toBe("interests");
    expect(readerProfileProblem(draft({ interests: "<i>" }), { isAuthor: false })?.kind).toBe("markup");
  });

  it("tidies like the database does", () => {
    expect(tidyLine("  с.   Кузьминское  ")).toBe("с. Кузьминское");
    expect(tidyParagraph("Люблю\r\n\n\n\nБродского  и   Цветаеву ")).toBe("Люблю\n\nБродского и Цветаеву");
  });

  it("reads the database's refusals", () => {
    expect(fieldFromServerHint("reader_profile_place")).toBe("place");
    expect(fieldFromServerHint("something_else")).toBeNull();
    expect(isIncompleteProfileError({ message: "x", hint: "reader_profile_incomplete" })).toBe(true);
    expect(isIncompleteProfileError(new Error("x"))).toBe(false);
  });
});

describe("the house avatars", () => {
  it("are the same set the database allows", () => {
    const migrations = path.join(process.cwd(), "supabase", "migrations");
    const latest = readdirSync(migrations)
      .filter((file) => file.endsWith(".sql"))
      .sort()
      .map((file) => readFileSync(path.join(migrations, file), "utf8"))
      .filter((sql) => sql.includes("function public.boks_reader_starter_avatars"))
      .pop();
    const body = latest?.split("function public.boks_reader_starter_avatars")[1] ?? "";
    const ids = [...(body.match(/array\[([^\]]*)\]/)?.[1] ?? "").matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
    expect(ids.sort()).toEqual(readerAvatars.map((avatar) => avatar.id).sort());
  });

  it("each has both picture sizes", () => {
    const files = readdirSync(path.join(process.cwd(), "public", "reader-profile", "avatars"));
    for (const { id } of readerAvatars) {
      expect(files).toContain(`${id}.webp`);
      expect(files).toContain(`${id}-128.webp`);
    }
  });
});
