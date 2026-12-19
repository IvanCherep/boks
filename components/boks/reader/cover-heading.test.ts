import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { aftertasteTags } from "@/lib/boks/contracts";
import { AftertasteIcon } from "./aftertaste-icon";
import { coverTitleWord } from "./cover-heading";

describe("coverTitleWord", () => {
  it("measures the longest word, not the whole title", () => {
    expect(coverTitleWord("Незнакомка")).toEqual({ "--cover-word": 10 });
    expect(coverTitleWord("Душа, идущая на свет")).toEqual({ "--cover-word": 6 });
    expect(coverTitleWord("")).toEqual({ "--cover-word": 1 });
  });
});

describe("the four answers after a bok", () => {
  it("draws each one, and each one differently", () => {
    const drawn = aftertasteTags.map((tag) => renderToStaticMarkup(createElement(AftertasteIcon, { tag })));
    expect(drawn).toHaveLength(4);
    expect(new Set(drawn).size).toBe(4);
    expect(drawn.every((svg) => svg.includes("<path") && svg.includes("<circle"))).toBe(true);
  });
});
