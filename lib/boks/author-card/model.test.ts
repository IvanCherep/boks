import { describe, expect, it } from "vitest";
import {
  cardImageDesign,
  cardImageLanguage,
  cardImagePath,
  authorCardFrom,
  cardCoverPath,
  cardMaterialsPath,
  cardPath,
  channelHref,
  linkKey,
  materialDisplay,
  materialFrom,
  networkOf,
} from "./model";
import { inferLink, parseLinkList } from "./link-list";

const id = "0c00b000-0000-4000-8000-000000000001";

describe("author card model", () => {
  it("reads the card a reader gets, and drops what it cannot open", () => {
    const card = authorCardFrom({
      handle: "prokhorov",
      name: "Алексей Прохоров",
      photoVersion: 2,
      channels: [
        { network: "telegram", url: "https://t.me/AlexProPoet", label: null },
        { network: "web", url: "javascript:alert(1)", label: "x" },
        { network: "myspace", url: "https://myspace.com/x", label: null },
      ],
      picks: [{ id, title: "Голос", url: "https://band.link/AAbIK", onCard: true, cover: 1 }, { id: "nope", title: "x", url: "https://x.ru" }],
      materials: 63,
    });
    expect(card?.channels).toEqual([{ network: "telegram", url: "https://t.me/AlexProPoet", label: null }]);
    expect(card?.picks.map((pick) => pick.title)).toEqual(["Голос"]);
    expect(card?.materials).toBe(63);
    expect(card?.design).toBe("classic");
    expect(authorCardFrom({ handle: "x", design: "wolf" })?.design).toBe("wolf");
    expect(authorCardFrom({ handle: "x", design: "removed" })?.design).toBe("classic");
    expect(authorCardFrom(null)).toBeNull();
    expect(authorCardFrom({ name: "no handle" })).toBeNull();
  });

  it("builds the card's addresses", () => {
    expect(cardPath("@prokhorov")).toBe("/@prokhorov/card");
    expect(cardMaterialsPath("prokhorov")).toBe("/@prokhorov/card/materials");
    expect(cardPath("prokhorov", "wolf")).toBe("/@prokhorov/card?design=wolf");
    expect(cardMaterialsPath("prokhorov", "nope")).toBe("/@prokhorov/card/materials");
    expect(cardCoverPath({ id, cover: 3 })).toBe(`/card-covers/${id}?v=3`);
    expect(cardCoverPath({ id, cover: null })).toBeNull();
  });

  it("opens a network's link only on its own host, over https, and never a share dialog", () => {
    expect(channelHref({ network: "telegram", url: "https://t.me/AlexProPoet" })).toBe("https://t.me/AlexProPoet");
    expect(channelHref({ network: "vk", url: "https://m.vk.com/id656806991" })).toBe("https://m.vk.com/id656806991");
    expect(channelHref({ network: "telegram", url: "https://evil.example/t.me" })).toBeNull();
    expect(channelHref({ network: "telegram", url: "http://t.me/x" })).toBeNull();
    expect(channelHref({ network: "facebook", url: "https://facebook.com/sharer/sharer.php?u=x" })).toBeNull();
    expect(channelHref({ network: "web", url: "http://example.org/" })).toBe("http://example.org/");
    expect(channelHref({ network: "web", url: "https://user:pw@example.org/" })).toBeNull();
  });

  it("knows a network by its host", () => {
    expect(networkOf("https://www.instagram.com/alexpropoet")).toBe("instagram");
    expect(networkOf("https://max.ru/join/abc")).toBe("max");
    expect(networkOf("https://stihi.ru/avtor/1")).toBe("web");
  });

  it("calls two links the same the way an author would", () => {
    expect(linkKey("https://www.T.me/AlexProPoet/?utm_source=x")).toBe(linkKey("http://t.me/alexpropoet"));
    expect(linkKey("https://example.org/a?id=1")).not.toBe(linkKey("https://example.org/a?id=2"));
  });

  it("shows a material's label, date and credit", () => {
    const material = materialFrom({ id, title: "О чём могут рассказать вещи", url: "https://degysta.ru/x", label: "Интервью", date: "2026-11-23", person: "Ирина К." });
    expect(material).not.toBeNull();
    const shown = materialDisplay(material!, "ru");
    expect(shown.meta).toMatch(/^Интервью · 23 нояб\.? 2026/);
    expect(shown.credit).toBe("Ирина К. · degysta.ru");
    expect(shown.initials).toBe("И");
    expect(materialFrom({ id, title: "x", url: "ftp://x.ru" })).toBeNull();
  });
});

describe("pasted lists of links", () => {
  it("tells a profile from a post", () => {
    expect(inferLink("t.me/AlexProPoet")).toMatchObject({ destination: "channel", network: "telegram", title: "Telegram" });
    expect(inferLink("https://t.me/AlexProPoet/287")).toMatchObject({ destination: "material", network: "telegram" });
    expect(inferLink("https://vk.com/wall-43991890_37671")).toMatchObject({ destination: "material", network: "vk" });
    expect(inferLink("https://vk.com/id656806991", "en")).toMatchObject({ destination: "channel", title: "VK" });
    expect(inferLink("javascript:alert(1)")).toBeNull();
  });

  it("reads a bibliography with dates, outlets and titles", () => {
    const parsed = parseLinkList(
      [
        "Соцсети:",
        "https://t.me/AlexProPoet",
        "https://vk.com/id656806991",
        "",
        "23.11.2026",
        "Владимирская областная научная библиотека",
        "«Хористки» на «Ночи искусств»",
        "https://vk.ru/wall-43991890_37671",
        "",
        "Интервью — https://degysta.ru/intervyu/intervyu-segodnya/o-chyom-mogut-rasskazat-veshhi-aleksej-prohorov/",
      ].join("\n")
    );
    expect(parsed.map((link) => link.destination)).toEqual(["channel", "channel", "material", "material"]);
    expect(parsed[2]).toMatchObject({ date: "2026-11-23", source: "Владимирская областная научная библиотека", title: "«Хористки» на «Ночи искусств»" });
    expect(parsed[3]).toMatchObject({ title: "Интервью", url: expect.stringContaining("degysta.ru") });
  });

  it("finds nothing in plain text", () => {
    expect(parseLinkList("Просто строка без ссылок")).toEqual([]);
  });
  it("reads a date at the start of a link's own line", () => {
    const [item] = parseLinkList("12.03.2026 Интервью о книге https://example.org/a");
    expect(item).toMatchObject({ date: "2026-03-12", title: "Интервью о книге", destination: "material" });
    const [bare] = parseLinkList("2026-03-12 https://example.org/b");
    expect(bare.date).toBe("2026-03-12");
  });
  it("puts the link picture's language in its one parameter", () => {
    expect(cardImagePath("@prokhorov", "abc", "en", "wolf")).toBe("/a/prokhorov/card/card.jpg?v=abc.wolf-en");
    expect(cardImageLanguage(new URLSearchParams("v=abc.wolf-en"))).toBe("en");
    expect(cardImageDesign(new URLSearchParams("v=abc.wolf-en"))).toBe("wolf");
    // Addresses from before the designs, and made-up ones: the author's own choice.
    expect(cardImageDesign(new URLSearchParams("v=abc-en"))).toBeNull();
    expect(cardImageDesign(new URLSearchParams("v=abc.nope-en"))).toBeNull();
    expect(cardImageLanguage(new URLSearchParams("v=abc-en"))).toBe("en");
    expect(cardImageLanguage(new URLSearchParams("v=abc-ru"))).toBe("ru");
    expect(cardImageLanguage(new URLSearchParams("v=abc&l=en"))).toBe("en");
  });
});
