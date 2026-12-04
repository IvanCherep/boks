import { describe, expect, it } from "vitest";
import { fixedHolidays, holidaysOn, orthodoxEaster } from "./holidays";
import { anniversary, eventHeading, isRoundAnniversary, lifeYears, loadAlmanac } from "./almanac";

describe("the almanac's holidays", () => {
  it("finds Orthodox Easter", () => {
    expect(orthodoxEaster(2025).toISOString().slice(0, 10)).toBe("2025-04-20");
    expect(orthodoxEaster(2026).toISOString().slice(0, 10)).toBe("2026-04-12");
    expect(orthodoxEaster(2027).toISOString().slice(0, 10)).toBe("2027-05-02");
  });

  it("moves Mother's Day and Father's Day with the year", () => {
    expect(holidaysOn("2026-11-29")[0].title.ru).toBe("День матери");
    expect(holidaysOn("2027-11-28")[0].title.ru).toBe("День матери");
    expect(holidaysOn("2026-10-18")[0].title.ru).toBe("День отца");
    expect(holidaysOn("2026-02-22")[0].title.ru).toBe("Прощёное воскресенье");
  });

  it("keeps fixed holidays on their date, one per date, every date real", () => {
    expect(holidaysOn("2026-03-21")[0].title.ru).toBe("Всемирный день поэзии");
    expect(holidaysOn("2026-12-07")).toEqual([]);
    const dates = fixedHolidays.map((holiday) => holiday.date);
    expect(new Set(dates).size).toBe(dates.length);
    for (const date of dates) expect(Number.isNaN(Date.parse(`2028-${date}T00:00:00Z`))).toBe(false);
  });
});

describe("the poet of the day", () => {
  it("counts the years in both languages", () => {
    const tyutchev = { event: "birth" as const, year: 1803 };
    expect(anniversary(tyutchev, 2026, "ru")).toBe("223 года со дня рождения");
    expect(anniversary(tyutchev, 2026, "en")).toBe("born 223 years ago");
    expect(anniversary({ event: "death", year: 2021 }, 2026, "ru")).toBe("5 лет со дня смерти");
    expect(anniversary({ event: "death", year: 2025 }, 2026, "ru")).toBe("1 год со дня смерти");
    expect(anniversary({ event: "birth", year: 2026 }, 2026, "ru")).toBeNull();
  });

  it("marks round anniversaries", () => {
    expect(isRoundAnniversary(225)).toBe(true);
    expect(isRoundAnniversary(50)).toBe(true);
    expect(isRoundAnniversary(85)).toBe(true);
    expect(isRoundAnniversary(223)).toBe(false);
    expect(isRoundAnniversary(110)).toBe(false);
  });

  it("writes the years of a life and a heading that fits anyone", () => {
    expect(lifeYears({ born: 1803, died: 1873 }, "ru")).toBe("1803–1873");
    expect(lifeYears({ born: null, died: 1873 }, "en")).toBe("d. 1873");
    expect(eventHeading("death", "ru")).toBe("День памяти");
  });

  it("reads the side of the interface language, and nothing for a missing or empty day", async () => {
    const day = {
      date: "2026-12-05",
      ru: { holiday: { title: "Праздник", note: "…" }, poet: null, also: [] },
      en: { holiday: null, poet: null, also: [] },
    };
    const fetcher = (async (url: string) => url.endsWith("2026-12-05.json")
      ? new Response(JSON.stringify(day))
      : new Response("", { status: 404 })) as typeof fetch;
    expect((await loadAlmanac("2026-12-05", "ru", fetcher))?.holiday?.title).toBe("Праздник");
    expect(await loadAlmanac("2026-12-05", "en", fetcher)).toBeNull();
    expect(await loadAlmanac("2026-12-06", "ru", fetcher)).toBeNull();
    expect(await loadAlmanac("../secret", "ru", fetcher)).toBeNull();
  });
});
