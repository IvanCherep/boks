/**
 * The house avatars and the page's background (ADR 0018).
 *
 * Anyone may choose any of these today. A reward pass will later decide which
 * an account holds; until then the database's `boks_reader_starter_avatars()`
 * is the gate and must list exactly these ids (checked in `identity.test.ts`).
 * The pictures come from the Boks Pass handoff (2026-12-02), sources in
 * `public/reader-profile/`: 512 px for the page, 128 px for comments.
 */
export type ReaderAvatar = {
  id: string;
  name: { en: string; ru: string };
};

export const readerAvatars: readonly ReaderAvatar[] = [
  { id: "cat", name: { en: "The learned cat", ru: "Учёный кот" } },
  { id: "pushkin", name: { en: "Pushkin", ru: "Пушкин" } },
  { id: "leshy", name: { en: "The leshy", ru: "Леший" } },
  { id: "balda", name: { en: "Balda", ru: "Балда" } },
  { id: "chernomor", name: { en: "Chernomor", ru: "Черномор" } },
  { id: "shamakhan", name: { en: "The Tsaritsa of Shamakhan", ru: "Шамаханская царица" } },
  { id: "yaga", name: { en: "Baba Yaga", ru: "Баба-яга" } },
  { id: "dadon", name: { en: "Tsar Dadon", ru: "Царь Дадон" } },
];

/** The author's page photo, offered to authors only. */
export const authorPhotoAvatar = "author";

export function isHouseAvatar(id: string | null | undefined): id is string {
  return Boolean(id) && readerAvatars.some((avatar) => avatar.id === id);
}

export function houseAvatarSrc(id: string, size: "small" | "large" = "large") {
  return `/reader-profile/avatars/${id}${size === "small" ? "-128" : ""}.webp`;
}

/** One background for every page until readers can choose their own. */
export const readerBackground = {
  wide: "/reader-profile/background-wide.webp",
  tall: "/reader-profile/background-tall.webp",
};
