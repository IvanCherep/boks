import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { MyReaderProfile, ReaderWardrobeItem } from "@/components/boks/client-types";
import { authorPhotoAvatar, initialsAvatar, readerAvatars, readerBackgrounds } from "./catalog";
import { avatarChoices, backgroundChoices } from "./wardrobe";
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
  background: null,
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

describe("the wardrobe", () => {
  // The rows the migration seeds into `reader_items`: (id, kind, tier, pass id, level, title).
  function databaseItems() {
    const migrations = path.join(process.cwd(), "supabase", "migrations");
    const sql = readdirSync(migrations)
      .filter((file) => file.endsWith(".sql"))
      .sort()
      .map((file) => readFileSync(path.join(migrations, file), "utf8"))
      .filter((text) => text.includes("insert into public.reader_items"))
      // Only the seeded rows, not the table's own check constraint.
      .map((text) => text.split("insert into public.reader_items")[1].split("on conflict")[0])
      .join("\n");
    return [...sql.matchAll(/\('([a-z0-9-]+)', '(avatar|background|frame|name_icon)', '([a-z_]+)'/g)].map((match) => ({ id: match[1], kind: match[2], tier: match[3] }));
  }

  it("draws exactly the avatars and backgrounds the database knows", () => {
    const items = databaseItems();
    expect(items.filter((item) => item.kind === "avatar").map((item) => item.id).sort()).toEqual(readerAvatars.map((avatar) => avatar.id).sort());
    expect(items.filter((item) => item.kind === "background").map((item) => item.id).sort()).toEqual(readerBackgrounds.map((background) => background.id).sort());
  });

  it("gives everyone the two plain avatars and nothing else", () => {
    expect(databaseItems().filter((item) => item.tier === "starter").map((item) => item.id).sort()).toEqual(["reader-man", "reader-woman"]);
  });

  it("makes the two quest rewards earnable, not gifts", () => {
    expect(databaseItems().filter((item) => item.tier === "quest").map((item) => item.id).sort()).toEqual(["gift-21", "gift-23", "rain-kiosk", "roofs-at-dusk"]);
  });

  it("has every picture an item needs", () => {
    const avatars = readdirSync(path.join(process.cwd(), "public", "reader-profile", "avatars"));
    for (const { id } of readerAvatars) {
      expect(avatars).toContain(`${id}.webp`);
      expect(avatars).toContain(`${id}-128.webp`);
    }
    const backgrounds = readdirSync(path.join(process.cwd(), "public", "reader-profile", "backgrounds"));
    for (const { id } of readerBackgrounds) {
      for (const size of ["wide", "tall", "thumb"]) expect(backgrounds).toContain(`${id}-${size}.webp`);
    }
  });
});

describe("what a reader may put on", () => {
  const words = { authorPhoto: "Фото", noAvatar: "Без аватара", houseBackground: "Без фона" };
  const item = (id: string, kind: ReaderWardrobeItem["kind"], held: boolean) => ({ id, kind, tier: "gift", passLevel: null, held }) as ReaderWardrobeItem;
  const profile = (wardrobe: ReaderWardrobeItem[], patch: Partial<MyReaderProfile> = {}) => ({ wardrobe, isAuthor: false, authorPhotoVersion: null, ...patch }) as MyReaderProfile;
  const [first, second] = readerAvatars.map((avatar) => avatar.id);
  const background = readerBackgrounds[0].id;

  it("lists what is held and never names the rest", () => {
    const mine = profile([item(first, "avatar", true), item(second, "avatar", false), item(background, "background", false)]);
    expect(avatarChoices(mine, words, "ru").map((choice) => choice.id)).toEqual([initialsAvatar, first]);
    expect(backgroundChoices(mine, words, "ru")).toEqual([]);
  });

  it("offers no background beside a held one, so it can be taken off", () => {
    expect(backgroundChoices(profile([item(background, "background", true)]), words, "ru").map((choice) => choice.id)).toEqual([null, background]);
  });

  it("offers the page photo to an author who has one", () => {
    expect(avatarChoices(profile([], { isAuthor: true, authorPhotoVersion: 3 }), words, "ru").map((choice) => choice.id)).toEqual([authorPhotoAvatar, initialsAvatar]);
    expect(avatarChoices(null, words, "ru").map((choice) => choice.id)).toEqual([initialsAvatar]);
  });
});
