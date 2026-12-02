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
  // Everyone's (tier `starter`).
  { id: "reader-woman", name: { en: "Reader (her)", ru: "Читательница" } },
  { id: "reader-man", name: { en: "Reader (him)", ru: "Читатель" } },
  // Gifts from the team; gift-23 and gift-21 are earned in the cabinet (tier `quest`).
  { id: "gift-23", name: { en: "The tasty book", ru: "Книжный гурман" } },
  { id: "gift-21", name: { en: "Little star", ru: "Звёздочка" } },
  { id: "gift-01", name: { en: "The reading moon", ru: "Месяц-книгочей" } },
  { id: "gift-02", name: { en: "Girl with a book", ru: "Девушка с книгой" } },
  { id: "gift-03", name: { en: "Boy with a book", ru: "Юноша с книгой" } },
  { id: "gift-04", name: { en: "The inkwell", ru: "Чернильница" } },
  { id: "gift-05", name: { en: "A book for a present", ru: "Книга-подарок" } },
  { id: "gift-06", name: { en: "The candle", ru: "Свеча" } },
  { id: "gift-07", name: { en: "The red moon", ru: "Красный месяц" } },
  { id: "gift-08", name: { en: "Pebble in a cap", ru: "Камешек в колпаке" } },
  { id: "gift-09", name: { en: "Paper boat", ru: "Бумажный кораблик" } },
  { id: "gift-10", name: { en: "The lantern", ru: "Фонарь" } },
  { id: "gift-11", name: { en: "A cup of cocoa", ru: "Чашка какао" } },
  { id: "gift-12", name: { en: "Book heart", ru: "Книжное сердце" } },
  { id: "gift-13", name: { en: "Bully mushroom", ru: "Гриб-задира" } },
  { id: "gift-14", name: { en: "Typewriter", ru: "Пишущая машинка" } },
  { id: "gift-15", name: { en: "Theatre mask", ru: "Театральная маска" } },
  { id: "gift-16", name: { en: "The cross book", ru: "Сердитая книга" } },
  { id: "gift-17", name: { en: "A letter with a star", ru: "Письмо со звездой" } },
  { id: "gift-18", name: { en: "The golden key", ru: "Золотой ключ" } },
  { id: "gift-19", name: { en: "A poet's bust", ru: "Бюст поэта" } },
  { id: "gift-20", name: { en: "The magic door", ru: "Волшебная дверь" } },
  { id: "gift-22", name: { en: "The bookshop", ru: "Книжная лавка" } },
  // Boks Pass rewards.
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
  // Earned by the referral link: 30 and 100 people (tier `quest`).
  { id: "rain-kiosk", name: { en: "The bookshop in the rain", ru: "Книжная лавка под дождём" } },
  { id: "roofs-at-dusk", name: { en: "Sunset over the roofs", ru: "Закат над крышами" } },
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

/** A small picture of any reward: an avatar's face, or a background's thumbnail. */
export function rewardThumbSrc(id: string) {
  return isReaderBackground(id) ? readerBackgroundSrc(id).thumb : houseAvatarSrc(id, "small");
}
