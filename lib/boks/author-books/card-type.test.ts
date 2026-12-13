import { describe, expect, it } from "vitest";
import { cardType, column, em, glue } from "./card-type";

const nbsp = String.fromCharCode(0xa0);

describe("the words of a book card (the kit's layout)", () => {
  it("sets a short title on one line at the largest size, with the full stop", () => {
    const type = cardType("Алексей Прохоров", "Верослов");
    expect(type.title).toMatchObject({ size: 94, rows: ["Верослов"], leading: 1.06, stop: true });
    expect(type.author).toMatchObject({ size: 48, rows: ["Алексей Прохоров"], gap: 14 });
  });

  it("balances a longer title over two lines, set tight, the author further up", () => {
    const type = cardType("Алексей Прохоров", "Монологи чувств и вещей");
    expect(type.title.rows).toEqual(["Монологи", `чувств и${nbsp}вещей`]);
    expect(type.title.leading).toBeGreaterThanOrEqual(0.92);
    expect(type.author.gap).toBeCloseTo(0.8 * type.author.size);
  });

  it("keeps every line inside the column and the block below 170 px", () => {
    const title = "Избранные стихотворения и поэмы разных лет, а также переводы, письма и записные книжки";
    const type = cardType("Константин Константинопольский-Задунайский", title);
    for (const row of type.title.rows) expect(em(row) * type.title.size).toBeLessThanOrEqual(column.width);
    const height = type.author.rows.length * type.author.size * 1.06 + type.author.gap + type.title.rows.length * type.title.size * type.title.leading + type.title.after * type.title.size;
    expect(height).toBeLessThanOrEqual(630 - column.bottom - column.highest);
    expect(type.author.size).toBeLessThanOrEqual(Math.max(24, Math.floor(type.title.size * 0.67)));
  });

  it("adds no full stop after the title's own punctuation", () => {
    expect(cardType("Автор", "Где ты?").title.stop).toBe(false);
    expect(cardType("Автор", "Стихи…").title.stop).toBe(false);
  });

  it("keeps one-letter prepositions with their word", () => {
    expect(glue("Стихи о любви и смерти")).toBe(`Стихи о${nbsp}любви и${nbsp}смерти`);
  });
});
