import { describe, expect, it } from "vitest";
import { cyrillic, messageStrings } from "@/lib/i18n/messages-check";
import { deskWords, historyCodes, historyLine } from "./desk-messages";

describe("the Workshop's words", () => {
  it("has every English word, in English", () => {
    const strings = messageStrings(deskWords.en);
    expect(strings.length).toBeGreaterThan(150);
    for (const [path, text] of strings) {
      // The tail of a sentence around a title may be empty («Редакция ответила про «…»»).
      if (!path.endsWith(".after")) expect(text.trim(), path).not.toBe("");
      expect(cyrillic.test(text), `${path}: ${text}`).toBe(false);
    }
  });

  it("keeps the Russian as it was", () => {
    expect(deskWords.ru.yearLeft(1)).toBe("В этом году ещё 1 серия.");
    expect(deskWords.ru.yearLeft(12)).toBe("В этом году ещё 12 серий.");
    expect(deskWords.ru.statusQueued(2, "на этой неделе")).toBe("В очереди второй, на этой неделе");
    expect(deskWords.ru.readAloudCount(3)).toBe("Прочитайте вслух 3 текста");
    expect(deskWords.ru.welcomeSeries(true, null)).toBe(
      "Редакция рисует серии в вашем порядке. Готовую серию вы смотрите первыми и публикуете сами. Если что-то нужно доработать или текст не может выйти, редакция всегда объяснит почему."
    );
  });

  it("counts and orders in English", () => {
    expect(deskWords.en.statusQueued(1, "next week")).toBe("1st in the queue, next week");
    expect(deskWords.en.inQueue(12)).toBe("12th in the queue");
    expect(deskWords.en.inQueue(23)).toBe("23rd in the queue");
    expect(deskWords.en.readAloudCount(1)).toBe("Read 1 text aloud");
    expect(deskWords.en.wordsAloud(120, 2)).toBe("120 words · about 2 min aloud");
  });

  it("reads old Russian history entries and new codes alike", () => {
    expect(historyLine("Отложил на потом", deskWords.en)).toBe(deskWords.en.historyShelved);
    expect(historyLine(historyCodes.returned, deskWords.en)).toBe("Returned it to work");
    expect(historyLine(historyCodes.returned, deskWords.ru)).toBe("Вернул в работу");
    expect(historyLine("Записал дубль с суфлёром", deskWords.ru)).toBe("Записал с суфлёром");
    expect(historyLine("something else", deskWords.en)).toBe("something else");
  });
});
