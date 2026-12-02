import { defineMessages, plural } from "@/lib/i18n/messages";

/** The reader page's quotes, sharing and the invitation to have a cabinet of one's own. */
export const readerPageMessages = defineMessages(
  {
    quotes: "Quotes",
    allQuotes: (count: number) => `All quotes · ${count}`,
    quotesTitle: (name: string) => `Quotes · ${name}`,
    myQuotesTitle: "Your quotes",
    moreQuotes: "Show more",
    quotesFailed: "Could not load the quotes. Try again.",
    quotesEmptyMine: "Select a line while reading and choose “Save for myself”: it will appear here.",
    openQuoteBok: (title: string) => `Read “${title}”`,
    close: "Close",
    showAllLiked: (count: number) => `Show all · ${count}`,
    showFewerLiked: "Show fewer",
    share: "Share",
    shareMineTitle: "Share your cabinet",
    shareTitle: "Share this reader's page",
    shareMineLead: "Friends see your quotes, likes and authors. Everyone who comes by it counts toward the “Little star”.",
    shareMineLeadPlain: "Friends see your quotes, likes and the authors you read.",
    shareLead: "Your own link: whoever comes by it counts toward your “Little star”.",
    shareReader: "Reader's cabinet",
    shareAuthor: "Author's page",
    shareAuthorNote: "Two different addresses: /r/ is the reader's cabinet, /@ is the author's page.",
    joinTitle: "And where is your cabinet?",
    joinLead: "A name, a city, the quotes you love and avatars you earn for quests.",
    joinGuest: "Start my cabinet",
    joinIncomplete: "Fill in my cabinet",
  },
  {
    ru: {
      quotes: "Цитаты",
      allQuotes: (count: number) => `Все цитаты · ${count}`,
      quotesTitle: (name: string) => `Цитаты · ${name}`,
      myQuotesTitle: "Ваши цитаты",
      moreQuotes: "Показать ещё",
      quotesFailed: "Не получилось загрузить цитаты. Попробуйте ещё раз.",
      quotesEmptyMine: "Выделите строку во время чтения и выберите «Сохранить себе»: она появится здесь.",
      openQuoteBok: (title: string) => `Читать «${title}»`,
      close: "Закрыть",
      showAllLiked: (count: number) => `Показать все · ${count}`,
      showFewerLiked: "Свернуть",
      share: "Поделиться",
      shareMineTitle: "Поделиться кабинетом",
      shareTitle: "Поделиться страницей читателя",
      shareMineLead: "Друзья увидят ваши цитаты, лайки и авторов. Каждый, кто придёт по ссылке, засчитается в «Звёздочку».",
      shareMineLeadPlain: "Друзья увидят ваши цитаты, лайки и авторов, которых вы читаете.",
      shareLead: "Ссылка ваша: кто придёт по ней, засчитается в вашу «Звёздочку».",
      shareReader: "Кабинет читателя",
      shareAuthor: "Авторская страница",
      shareAuthorNote: "Это два разных адреса: /r/ ведёт в кабинет читателя, /@ на авторскую страницу.",
      joinTitle: "А где ваш кабинет?",
      joinLead: "Имя, город, любимые цитаты и аватарки за задания.",
      joinGuest: "Завести свой кабинет",
      joinIncomplete: "Заполнить свой кабинет",
    },
  },
);

export function quotesLabel(locale: "ru" | "en", count: number) {
  return locale === "ru"
    ? `${count} ${plural("ru", count, { one: "цитата", few: "цитаты", many: "цитат", other: "цитаты" })}`
    : `${count} ${count === 1 ? "quote" : "quotes"}`;
}
