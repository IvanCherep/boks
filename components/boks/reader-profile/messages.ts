import { defineMessages, plural } from "@/lib/i18n/messages";

/** Every word of the reader's profile, the form and the invitations. */
export const readerProfileMessages = defineMessages(
  {
    // The page
    yourProfile: "Reader's cabinet",
    readerProfile: "Reader",
    back: "Back",
    edit: "Edit",
    loading: "Opening the page…",
    loadFailed: "Could not open this page.",
    retry: "Try again",
    notFound: "There is no such reader.",
    notYet: "This reader has not introduced themselves yet.",
    notYetMine: "Introduce yourself: name, last name and where you live. Then comments, and this page, are yours.",
    fillIn: "Fill in my profile",
    authorPage: "Author page",
    readingSince: (date: string) => `Reading boks since ${date}`,
    interests: "Literary interests",
    liked: "Liked",
    likedCount: (count: number) => `${count}`,
    likedEmpty: "Nothing liked yet.",
    likedEmptyMine: "Boks you like will appear here.",
    following: "Reads",
    followingLead: "Authors this reader follows",
    followingEmpty: "Not following anyone yet.",
    followingEmptyMine: "Follow authors from their pages: they will gather here.",
    editorialPage: "boks editorial page",
    openAuthor: (name: string) => `Open ${name}'s page`,
    minutes: (count: number) => `${count} min`,
    openBok: (title: string) => `Read “${title}”`,
    // The form
    formTitle: "Your reader profile",
    welcomeTitle: "Welcome to boks",
    welcomeLead: "Tell readers who you are. Your name signs your comments; your page shows where you are from and what you love to read.",
    inviteLead: "Comments are signed with names now. Tell readers who you are: it takes a minute.",
    firstName: "First name",
    lastName: "Last name",
    place: "City or place",
    placeHint: "A city, a village or a region: as you would say it.",
    placeExample: "Kazan",
    interestsLabel: "Literary interests",
    optional: "optional",
    interestsExample: "I love fantasy, Brodsky and long winter novels",
    avatar: "Avatar",
    noAvatar: "Initials",
    authorPhoto: "My author photo",
    authorName: "Your name, from your author page",
    authorNameNote: "It changes in the author's cabinet.",
    save: "Save",
    saving: "Saving…",
    saved: "Profile saved.",
    later: "Later",
    signOut: "Sign out",
    publicNote: "Your name and avatar are shown with your comments; your place, interests, likes and the authors you follow on your page. Your email is never shown.",
    saveFailed: "Could not save the profile.",
    problems: {
      firstName: { missing: "Enter your first name.", letters: "A name has letters only.", length: "Up to 40 characters.", markup: "No angle brackets." },
      lastName: { missing: "Enter your last name.", letters: "A last name has letters only.", length: "Up to 40 characters.", markup: "No angle brackets." },
      place: { missing: "Where do you live? A city or a village is enough.", letters: "Letters only.", length: "From 2 to 80 characters.", markup: "No angle brackets." },
      interests: { missing: "", letters: "", length: "Up to 280 characters.", markup: "No angle brackets." },
    },
    // Comments and the You page
    commentGateTitle: "Comments are signed with names",
    commentGateLead: "Tell readers your name and where you are from, and join the conversation.",
    commentGateButton: "Introduce myself",
    profileCardTitle: "Reader's cabinet",
    profileCardOpen: "Open my page",
    readerCabinetDetail: "Your page: name, likes, authors you read",
    authorCabinet: "Author's cabinet",
    authorCabinetDetail: "Your author page, works, publishing",
    cabinetsLabel: "Your two cabinets",
    profileCardInvite: "Fill in your name and city: they sign your comments.",
    newBadge: "new",
    openProfileOf: (name: string) => `Open ${name}'s page`,
  },
  {
    ru: {
      yourProfile: "Кабинет читателя",
      readerProfile: "Читатель",
      back: "Назад",
      edit: "Изменить",
      loading: "Открываем страницу…",
      loadFailed: "Не удалось открыть страницу.",
      retry: "Попробовать снова",
      notFound: "Такого читателя нет.",
      notYet: "Этот читатель ещё не рассказал о себе.",
      notYetMine: "Расскажите о себе: имя, фамилия и где вы живёте. Тогда и комментарии, и эта страница станут вашими.",
      fillIn: "Заполнить профиль",
      authorPage: "Страница автора",
      readingSince: (date: string) => `Читает boks с ${date}`,
      interests: "Литературные интересы",
      liked: "Понравилось",
      likedCount: (count: number) => `${count}`,
      likedEmpty: "Пока ничего не отмечено.",
      likedEmptyMine: "Здесь появятся боки, которые вам понравятся.",
      following: "Читает",
      followingLead: "Авторы, на которых подписан читатель",
      followingEmpty: "Пока ни на кого не подписан.",
      followingEmptyMine: "Подписывайтесь на авторов на их страницах: они соберутся здесь.",
      editorialPage: "страница редакции boks",
      openAuthor: (name: string) => `Открыть страницу: ${name}`,
      minutes: (count: number) => `${count} мин`,
      openBok: (title: string) => `Читать «${title}»`,
      formTitle: "Профиль читателя",
      welcomeTitle: "Добро пожаловать в boks",
      welcomeLead: "Расскажите читателям, кто вы. Имя подпишет ваши комментарии, а на вашей странице будет видно, откуда вы и что любите читать.",
      inviteLead: "Теперь комментарии подписываются именами. Расскажите, кто вы: это минута.",
      firstName: "Имя",
      lastName: "Фамилия",
      place: "Город или место",
      placeHint: "Город, село или регион: как вы сами скажете.",
      placeExample: "Казань",
      interestsLabel: "Литературные интересы",
      optional: "по желанию",
      interestsExample: "Люблю фэнтези, Бродского и длинные зимние романы",
      avatar: "Аватар",
      noAvatar: "Инициалы",
      authorPhoto: "Моё фото автора",
      authorName: "Ваше имя со страницы автора",
      authorNameNote: "Меняется в кабинете автора.",
      save: "Сохранить",
      saving: "Сохраняем…",
      saved: "Профиль сохранён.",
      later: "Позже",
      signOut: "Выйти",
      publicNote: "Имя и аватар видны в ваших комментариях; город, интересы, понравившееся и подписки на вашей странице. Почту никто не видит.",
      saveFailed: "Не удалось сохранить профиль.",
      problems: {
        firstName: { missing: "Введите имя.", letters: "В имени только буквы.", length: "Не длиннее 40 символов.", markup: "Без угловых скобок." },
        lastName: { missing: "Введите фамилию.", letters: "В фамилии только буквы.", length: "Не длиннее 40 символов.", markup: "Без угловых скобок." },
        place: { missing: "Где вы живёте? Достаточно города или села.", letters: "Только буквы.", length: "От 2 до 80 символов.", markup: "Без угловых скобок." },
        interests: { missing: "", letters: "", length: "Не длиннее 280 символов.", markup: "Без угловых скобок." },
      },
      commentGateTitle: "Комментарии подписываются именем",
      commentGateLead: "Расскажите читателям, как вас зовут и откуда вы, и присоединяйтесь к разговору.",
      commentGateButton: "Представиться",
      profileCardTitle: "Кабинет читателя",
      profileCardOpen: "Открыть мою страницу",
      readerCabinetDetail: "Ваша страница: имя, понравившееся, авторы",
      authorCabinet: "Кабинет автора",
      authorCabinetDetail: "Страница автора, произведения, публикация",
      cabinetsLabel: "Ваши кабинеты",
      profileCardInvite: "Укажите имя, фамилию и город: ими подписываются комментарии.",
      newBadge: "новое",
      openProfileOf: (name: string) => `Открыть страницу: ${name}`,
    },
  },
);

/** "since December 2026" / "с декабря 2026": the month in the genitive for Russian. */
export function readingSinceDate(iso: string, locale: "ru" | "en") {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (locale === "ru") {
    const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  }
  return date.toLocaleDateString("en", { month: "long", year: "numeric" });
}

export function likedBoksLabel(locale: "ru" | "en", count: number) {
  return locale === "ru"
    ? `${count} ${plural("ru", count, { one: "бок", few: "бока", many: "боков", other: "бока" })}`
    : `${count} ${count === 1 ? "bok" : "boks"}`;
}

export function followedAuthorsLabel(locale: "ru" | "en", count: number) {
  return locale === "ru"
    ? `${count} ${plural("ru", count, { one: "автор", few: "автора", many: "авторов", other: "автора" })}`
    : `${count} ${count === 1 ? "author" : "authors"}`;
}
