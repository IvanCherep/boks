import { describe, expect, it } from "vitest";
import { authorNameIn, readLatinNames, transliterate } from "./latin-name";

describe("authors' names in the English interface", () => {
  it("transliterates the everyday English way", () => {
    expect(transliterate("Дмитрий Воденников")).toBe("Dmitry Vodennikov");
    expect(transliterate("Дарья Мальо-Субботина")).toBe("Darya Malyo-Subbotina");
    expect(transliterate("Елена Щербакова")).toBe("Yelena Shcherbakova");
    expect(transliterate("Владимир Маяковский")).toBe("Vladimir Mayakovsky");
    expect(transliterate("А. Блок")).toBe("A. Blok");
    expect(transliterate("Emily Dickinson")).toBe("Emily Dickinson");
  });

  it("keeps the name as written in Russian and prefers the team's spelling in English", () => {
    const names = readLatinNames({ "Сергей Есенин": "Sergei Yesenin" });
    expect(authorNameIn("ru", "Сергей Есенин", names)).toBe("Сергей Есенин");
    expect(authorNameIn("en", "Сергей Есенин", names)).toBe("Sergei Yesenin");
    expect(authorNameIn("en", "Сергей Кубрин", names)).toBe("Sergey Kubrin");
  });

  it("reads only Latin spellings from the registry", () => {
    expect([...readLatinNames({ "Имя": "Имя", "Фамилия": 3, "Блок": "Blok" })]).toEqual([["Блок", "Blok"]]);
    expect(readLatinNames(null).size).toBe(0);
  });
});
