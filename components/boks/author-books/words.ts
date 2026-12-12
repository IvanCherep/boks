import { defineMessages } from "@/lib/i18n/messages";

/** Every reader-visible word of the book pages (`/@<handle>/books`). */
export const booksWords = defineMessages(
  {
    books: "Books",
    back: "Back",
    backToAuthor: "Back to the author's page",
    backToBooks: "All books",
    home: "boks, home",
    language: "RU",
    languageLabel: "Switch the interface to Russian",
    share: "Share",
    shareBooks: "Copy the link to these books",
    shareBook: "Copy the link to this book",
    copied: "Link copied",
    copyFailed: "Could not copy: the link is in the address bar.",
    upcoming: "Coming soon",
    works: "Pieces from the book on boks",
    openWork: "Open on boks",
    enlarge: "Enlarge the cover",
    close: "Close",
    coverOf: (title: string) => `Cover of “${title}”`,
    noBooks: "There are no books here yet.",
    notFound: "This book is not here.",
    notFoundAuthor: "This page is not here.",
    toBoks: "To boks",
    opensShop: "opens the shop in a new tab",
  },
  {
    ru: {
      books: "Книги",
      back: "Назад",
      backToAuthor: "Назад, на страницу автора",
      backToBooks: "Все книги",
      home: "boks, на главную",
      language: "EN",
      languageLabel: "Переключить интерфейс на английский",
      share: "Поделиться",
      shareBooks: "Скопировать ссылку на книги",
      shareBook: "Скопировать ссылку на книгу",
      copied: "Ссылка скопирована",
      copyFailed: "Не получилось скопировать: ссылка есть в адресной строке.",
      upcoming: "Скоро в продаже",
      works: "Произведения из книги на boks",
      openWork: "Открыть на boks",
      enlarge: "Увеличить обложку",
      close: "Закрыть",
      coverOf: (title: string) => `Обложка книги «${title}»`,
      noBooks: "Книг здесь пока нет.",
      notFound: "Такой книги здесь нет.",
      notFoundAuthor: "Такой страницы нет.",
      toBoks: "На boks",
      opensShop: "магазин откроется в новой вкладке",
    },
  }
);

export type BooksWords = (typeof booksWords)["en"];
