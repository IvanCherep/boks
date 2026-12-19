import { defineMessages, plural } from "@/lib/i18n/messages";

export type GoalLeft = { key: "follows" | "likes" | "comments" | "visits"; left: number };

const goalUnits = {
  en: {
    follows: { one: "follow", other: "follows" },
    likes: { one: "like", other: "likes" },
    comments: { one: "comment", other: "comments" },
    visits: { one: "person", other: "people" },
  },
  ru: {
    follows: { one: "подписка", few: "подписки", many: "подписок", other: "подписки" },
    likes: { one: "лайк", few: "лайка", many: "лайков", other: "лайка" },
    comments: { one: "комментарий", few: "комментария", many: "комментариев", other: "комментария" },
    visits: { one: "человек", few: "человека", many: "человек", other: "человека" },
  },
} as const;

/** "5 подписок, 3 лайка и 1 комментарий": what a quest still asks for. */
export function goalsLeft(locale: "ru" | "en", goals: readonly GoalLeft[]) {
  return new Intl.ListFormat(locale).format(goals.map(({ key, left }) => `${left} ${plural(locale, left, goalUnits[locale][key])}`));
}

/** Every word of the cabinet's quests and the reward that follows. */
export const readerQuestMessages = defineMessages(
  {
    title: "Gifts for quests",
    short: "Quests",
    waiting: (count: number) => (count === 1 ? "A gift is waiting!" : `${count} gifts are waiting!`),
    earned: (earned: number, total: number) => `${earned} of ${total} collected`,
    task: {
      bookworm: "Follow 5 authors, like 5 boks and leave 5 comments.",
      guide: "Share any bok or author. When 5 new people come by your link, the star is yours.",
    },
    goal: { follows: "Authors followed", likes: "Boks liked", comments: "Comments", visits: "People by your link" },
    left: (goals: readonly GoalLeft[]) => `Left: ${goalsLeft("en", goals)}`,
    avatar: "Avatar",
    background: "Background",
    friendsLead: "An avatar and two backgrounds as gifts",
    claim: "Collect the avatar",
    claiming: "Unwrapping…",
    wear: "Put it on",
    wearing: "You are wearing it",
    wearNow: "Put it on now",
    later: "Later",
    shareAnywhere: "Or press Share under any bok or author: your link always says it is yours.",
    inviteOpen: "Share the link",
    inviteLead: "Send a friend a Series: they hear a poem, you get one more person on the road.",
    inviteAnother: "Another one",
    inviteLiked: "You liked it",
    inviteText: (title: string, author: string) => `Listen in boks: “${title}”, ${author}`,
    revealEyebrow: "A new avatar",
    revealTitle: (name: string) => `“${name}” is yours!`,
    ladderTitle: "Invite friends",
    ladderTask: "Gifts for new readers who come by your link.",
    stepClaimed: "collected",
    stepReady: "ready to collect",
    stepOpen: "not yet",
    cameSoFar: (count: number) => `By your link: ${count}`,
    toNext: (left: number, name: string) => `${left} more to the “${name}” reward`,
    claimBackground: "Collect the background",
    backgroundOn: "on your page now",
    putBackground: "Put up",
    putBackgroundNow: "Put it on my page",
    revealBackground: "A new background",
    claimFailed: "Could not collect it. Try again.",
    wearFailed: "Could not put it on. Try again.",
  },
  {
    ru: {
      title: "Подарки за задания",
      short: "Задания",
      waiting: (count: number) => (count === 1 ? "Подарок ждёт вас!" : `Ждут подарки: ${count}`),
      earned: (earned: number, total: number) => `Получено ${earned} из ${total}`,
      task: {
        bookworm: "Подпишитесь на 5 авторов, поставьте 5 лайков и оставьте 5 комментариев.",
        guide: "Поделитесь любым боком или автором. Когда по вашей ссылке придут 5 новых человек, звёздочка ваша.",
      },
      goal: { follows: "Подписки на авторов", likes: "Лайки на боках", comments: "Комментарии", visits: "Пришли по ссылке" },
      left: (goals: readonly GoalLeft[]) => `Ещё ${goalsLeft("ru", goals)}`,
      avatar: "Аватар",
      background: "Фон",
      friendsLead: "В подарок аватар и два фона",
      claim: "Забрать аватарку",
      claiming: "Разворачиваем…",
      wear: "Надеть",
      wearing: "Сейчас на вас",
      wearNow: "Надеть сейчас",
      later: "Позже",
      shareAnywhere: "Или нажмите «Поделиться» под любым боком или автором: ваша ссылка всегда помнит, что она ваша.",
      inviteOpen: "Поделиться ссылкой",
      inviteLead: "Отправьте другу Series: он услышит стихи, а у вас станет на одного человека больше.",
      inviteAnother: "Другую",
      inviteLiked: "Вам понравилось",
      inviteText: (title: string, author: string) => `Послушай в boks: «${title}», ${author}`,
      revealEyebrow: "Новая аватарка",
      revealTitle: (name: string) => `Теперь у вас «${name}»!`,
      ladderTitle: "Пригласите друзей",
      ladderTask: "Подарки за новых читателей по вашей ссылке.",
      stepClaimed: "получено",
      stepReady: "можно забрать",
      stepOpen: "пока закрыто",
      cameSoFar: (count: number) => `По вашей ссылке: ${count}`,
      toNext: (left: number, name: string) => `ещё ${left} до награды «${name}»`,
      claimBackground: "Забрать фон",
      backgroundOn: "сейчас на вашей странице",
      putBackground: "Поставить фон",
      putBackgroundNow: "Поставить на свою страницу",
      revealBackground: "Новый фон",
      claimFailed: "Не получилось забрать. Попробуйте ещё раз.",
      wearFailed: "Не получилось надеть. Попробуйте ещё раз.",
    },
  },
);

/** "5 человек", "30 people": the stops on the road of friends. */
export function peopleLabel(locale: "ru" | "en", count: number) {
  return locale === "ru"
    ? `${count} ${plural("ru", count, { one: "человек", few: "человека", many: "человек", other: "человека" })}`
    : `${count} ${count === 1 ? "person" : "people"}`;
}
