import { defineMessages, plural } from "@/lib/i18n/messages";

/** Every word of the cabinet's quests and the reward that follows. */
export const readerQuestMessages = defineMessages(
  {
    title: "Gifts for quests",
    waiting: (count: number) => (count === 1 ? "A gift is waiting!" : `${count} gifts are waiting!`),
    earned: (earned: number, total: number) => `${earned} of ${total} collected`,
    task: {
      bookworm: "Follow 5 authors, like 5 boks and leave 5 comments.",
      guide: "Share any bok or author. When 5 new people come by your link, the star is yours.",
    },
    goal: { follows: "Authors followed", likes: "Likes", comments: "Comments", visits: "People by your link" },
    left: (count: number) => (count === 1 ? "One step left!" : `${count} steps left`),
    claim: "Collect the avatar",
    claiming: "Unwrapping…",
    wear: "Put it on",
    wearing: "You are wearing it",
    wearingNamed: "you are wearing it",
    wearNow: "Put it on now",
    later: "Later",
    shareBok: (title: string) => `Share “${title}”`,
    shareBoks: "Share boks",
    shareAnywhere: "Or press Share under any bok or author: your link always says it is yours.",
    revealEyebrow: "A new avatar",
    revealTitle: (name: string) => `“${name}” is yours!`,
    ladderTitle: "Bring friends",
    ladderTask: "Share any bok, author or your cabinet. Every new person who comes by your link is a step on the road.",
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
      waiting: (count: number) => (count === 1 ? "Подарок ждёт вас!" : `Ждут подарки: ${count}`),
      earned: (earned: number, total: number) => `Получено ${earned} из ${total}`,
      task: {
        bookworm: "Подпишитесь на 5 авторов, поставьте 5 лайков и оставьте 5 комментариев.",
        guide: "Поделитесь любым боком или автором. Когда по вашей ссылке придут 5 новых человек, звёздочка ваша.",
      },
      goal: { follows: "Подписки на авторов", likes: "Лайки", comments: "Комментарии", visits: "Пришли по ссылке" },
      left: (count: number) => (count === 1 ? "Остался один шаг!" : `Осталось ${count} ${plural("ru", count, { one: "шаг", few: "шага", many: "шагов", other: "шага" })}`),
      claim: "Забрать аватарку",
      claiming: "Разворачиваем…",
      wear: "Надеть",
      wearing: "Сейчас на вас",
      wearingNamed: "сейчас на вас",
      wearNow: "Надеть сейчас",
      later: "Позже",
      shareBok: (title: string) => `Поделиться «${title}»`,
      shareBoks: "Поделиться boks",
      shareAnywhere: "Или нажмите «Поделиться» под любым боком или автором: ваша ссылка всегда помнит, что она ваша.",
      revealEyebrow: "Новая аватарка",
      revealTitle: (name: string) => `Теперь у вас «${name}»!`,
      ladderTitle: "Приводите друзей",
      ladderTask: "Делитесь любым боком, автором или своим кабинетом. Каждый новый человек по вашей ссылке это шаг по дороге.",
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
