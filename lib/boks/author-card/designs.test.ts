import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cabinetCardDesigns, cardDesignNames, cardDesignOf, cardDesigns, designPictures, neighbourDesign } from "./designs";
import { cardRatio, printLayout, printWidth } from "./print-type";

const names = [
  "Алексей Прохоров", "Я", "Гофман", "Мария Сергеевна Кузнецова", "Анна-Мария Константиновна Преображенская-Тимофеева",
  "Jean-Christophe de Villeneuve-Saint-Germain", "Абвгдежзийклмнопрстуфхцчшщъыьэюяабвгдежзий", "@a_very_long_handle_without_any_breaks",
];
const addresses = ["tryboks.com/@a", "tryboks.com/@prokhorov", "tryboks.com/@a_very_long_handle_of_30_chars"];

describe("card designs", () => {
  it("are twenty-six, named in both languages, with their pictures in place", () => {
    expect(cardDesigns).toHaveLength(26);
    expect(new Set(cardDesigns.map(({ id }) => id)).size).toBe(26);
    for (const design of cardDesigns) {
      expect(cardDesignNames.ru[design.id]).toBeTruthy();
      expect(cardDesignNames.en[design.id]).toBeTruthy();
      for (const picture of [...designPictures(design, true), ...designPictures(design, false), `/share/card/${design.id}.jpg`])
        expect(existsSync(`public${picture}`), picture).toBe(true);
    }
  });

  it("are the ones the database accepts", () => {
    const sql = readFileSync("supabase/migrations/20261223100000_boks_card_designs.sql", "utf8");
    const list = /select array\[([^\]]+)\]/.exec(sql)![1];
    expect(Array.from(list.matchAll(/'([a-z]+)'/g), (match) => match[1])).toEqual(cardDesigns.map(({ id }) => id));
  });

  it("fall back to the classic card, and keep the choice among the cabinet's six", () => {
    expect(cardDesignOf("removed").id).toBe("classic");
    expect(cardDesignOf(null).id).toBe("classic");
    for (const design of cardDesigns) {
      const six = cabinetCardDesigns(design);
      expect(six).toHaveLength(6);
      expect(six).toContain(design);
    }
    expect(neighbourDesign(cardDesigns[25], 1)).toBe(cardDesigns[0]);
    expect(neighbourDesign(cardDesigns[0], -1)).toBe(cardDesigns[25]);
  });
});

describe("the printed words", () => {
  it("lose no letter and stay inside their place on every card", () => {
    for (const design of cardDesigns) {
      for (const name of names) {
        for (const address of addresses) {
          const layout = printLayout(design, { name, address });
          const about = `${design.id}: ${name} ${address}`;
          expect(layout.lines.join("").replace(/\s/g, ""), about).toBe(name.replace(/\s/g, ""));
          for (const [index, line] of layout.lines.entries()) {
            const light = layout.italic && index === 0;
            const width = light ? printWidth(line, "italic", -0.018) * 0.8 : printWidth(line + (index === layout.lines.length - 1 ? "." : ""), "display", -0.03);
            expect(width * layout.size, about).toBeLessThanOrEqual(layout.width * 1.001);
          }
          const height = layout.size * (layout.lines.length * 1.01 - (layout.italic ? 0.2 : 0)) + layout.role.gap + layout.role.size * 1.14;
          expect(layout.centre - height / 2, about).toBeGreaterThanOrEqual(design.bounds[0] * cardRatio - 0.6);
          expect(layout.centre + height / 2, about).toBeLessThanOrEqual(design.bounds[1] * cardRatio + 0.6);
          if (layout.address) {
            expect(layout.address.size, about).toBeGreaterThanOrEqual(3.02);
            expect(printWidth(address, "italic") * layout.address.size, about).toBeLessThanOrEqual(layout.address.width);
            expect(layout.address.centre - layout.address.size * 0.56, about).toBeGreaterThan(layout.centre + height / 2);
          }
        }
      }
    }
  });

  it("sets a usual name on two lines, whole", () => {
    expect(printLayout(cardDesigns[0], { name: "Алексей Прохоров", address: "tryboks.com/@prokhorov" }).lines).toEqual(["Алексей", "Прохоров"]);
    expect(printLayout(cardDesigns[0], { name: "Гофман", address: "tryboks.com/@g" }).lines).toEqual(["Гофман"]);
  });
});
