import { describe, expect, it } from "vitest";
import { fitText } from "@/components/boks/story-kit/kit-render";

// Each letter is as wide as half the font size: enough to see which size is picked.
function fakeContext() {
  const context = {
    font: "",
    measureText: (value: string) => ({ width: (Array.from(value).length * Number.parseInt(context.font, 10)) / 2 }) as TextMetrics,
  };
  return context;
}
const font = (size: number) => `${size}px KitTitle`;

describe("fitText", () => {
  it("shrinks a long word instead of cutting it into letters", () => {
    // «Киноискусство», 13 letters: 120 px is 780 px wide, too much for 700 px.
    const fitted = fitText(fakeContext(), "Киноискусство", font, 700, 120, 56, 3);
    expect(fitted.lines).toEqual(["Киноискусство"]);
    expect(fitted.size).toBe(106);
  });

  it("keeps the largest size when the words already fit", () => {
    const fitted = fitText(fakeContext(), "В животе у кита", font, 700, 120, 56, 3);
    expect(fitted.size).toBe(120);
    expect(fitted.lines).toEqual(["В животе", "у кита"]);
  });

  it("cuts a word only when even the smallest size cannot hold it", () => {
    const fitted = fitText(fakeContext(), "Сверхдлинноеслово", font, 300, 120, 56, 3);
    expect(fitted.size).toBe(56);
    expect(fitted.lines.join("")).toBe("Сверхдлинноеслово");
  });
});
