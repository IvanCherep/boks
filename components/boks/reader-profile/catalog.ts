/**
 * What a reader can wear on their page (ADR 0018): avatars and backgrounds.
 *
 * Not free for all. Each item is a Boks Pass reward (free or paid track) or a
 * team gift; an account wears only what it holds. The database owns that
 * (`reader_items`, `reader_item_grants`); this file only draws, and must name
 * the same ids as the database's catalogue (checked in `identity.test.ts`).
 * Pictures from the Boks Pass handoff (2026-12-02), in `public/reader-profile/`:
 * avatars 512 px for the page, 128 px for comments; backgrounds wide, tall
 * (phones) and a small thumbnail for the form.
 */
export type ReaderItem = {
  id: string;
  name: { en: string; ru: string };
};

export const readerAvatars: readonly ReaderItem[] = [
  { id: "cat", name: { en: "The learned cat", ru: "Учёный кот" } },
  { id: "leshy", name: { en: "The leshy", ru: "Леший" } },
  { id: "balda", name: { en: "Balda", ru: "Балда" } },
  { id: "chernomor", name: { en: "Chernomor", ru: "Черномор" } },
  { id: "shamakhan", name: { en: "The Tsaritsa of Shamakhan", ru: "Шамаханская царица" } },
  { id: "yaga", name: { en: "Baba Yaga", ru: "Баба-яга" } },
  { id: "dadon", name: { en: "Tsar Dadon", ru: "Царь Дадон" } },
  { id: "pushkin", name: { en: "Pushkin", ru: "Пушкин" } },
];

export const readerBackgrounds: readonly ReaderItem[] = [
  { id: "chernomor-gardens", name: { en: "Chernomor's gardens", ru: "Сады Черномора" } },
  { id: "balda-rope", name: { en: "Balda and the rope", ru: "Балда и верёвка" } },
  { id: "kazan-turn", name: { en: "The Kazan turn", ru: "Казанский поворот" } },
  { id: "belogorsk-night", name: { en: "Night at Belogorsk", ru: "Ночь у Белогорской" } },
  { id: "dream-bear", name: { en: "The bear from the dream", ru: "Медведь из сна" } },
  { id: "cockerel-dawn", name: { en: "The cockerel at dawn", ru: "Петушок на заре" } },
  { id: "pink-bakhchisaray", name: { en: "Pink Bakhchisaray", ru: "Розовый Бахчисарай" } },
  { id: "giant-level", name: { en: "The giant's level", ru: "Уровень великана" } },
];

/** The author's page photo, offered to authors only. */
export const authorPhotoAvatar = "author";

/** Initials, chosen on purpose (an author otherwise shows their page photo). */
export const initialsAvatar = "initials";

export function isHouseAvatar(id: string | null | undefined): id is string {
  return Boolean(id) && readerAvatars.some((avatar) => avatar.id === id);
}

export function houseAvatarSrc(id: string, size: "small" | "large" = "large") {
  return `/reader-profile/avatars/${id}${size === "small" ? "-128" : ""}.webp`;
}

export function isReaderBackground(id: string | null | undefined): id is string {
  return Boolean(id) && readerBackgrounds.some((background) => background.id === id);
}

export function readerBackgroundSrc(id: string) {
  return {
    wide: `/reader-profile/backgrounds/${id}-wide.webp`,
    tall: `/reader-profile/backgrounds/${id}-tall.webp`,
    thumb: `/reader-profile/backgrounds/${id}-thumb.webp`,
  };
}

export function readerItemName(id: string, language: "en" | "ru") {
  return [...readerAvatars, ...readerBackgrounds].find((item) => item.id === id)?.name[language] ?? id;
}
