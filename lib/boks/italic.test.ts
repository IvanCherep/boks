import { describe, expect, it } from "vitest";
import { hasItalic, italicRuns, markRuns, overlayItalic, stripItalic, toggleItalic } from "./italic";
import { docxXmlToText } from "./author/author-files";

describe("italic marks in a bok's text", () => {
  it("cuts a line into plain and italic runs", () => {
    expect(italicRuns("убежать от *его* зубов нельзя, *он* в *неё* вошёл.")).toEqual([
      { text: "убежать от ", italic: false },
      { text: "его", italic: true },
      { text: " зубов нельзя, ", italic: false },
      { text: "он", italic: true },
      { text: " в ", italic: false },
      { text: "неё", italic: true },
      { text: " вошёл.", italic: false },
    ]);
  });

  it("takes a phrase, punctuation inside and around", () => {
    expect(italicRuns("Прошу обратить внимание на употребление *знаков*.")[1]).toEqual({ text: "знаков", italic: true });
    expect(italicRuns("(*сладко, сладко*)")).toEqual([
      { text: "(", italic: false },
      { text: "сладко, сладко", italic: true },
      { text: ")", italic: false },
    ]);
    expect(italicRuns("*а*")).toEqual([{ text: "а", italic: true }]);
  });

  it("leaves the catalogue's own asterisks alone", () => {
    for (const text of [
      "* * *",
      "*  *  *",
      "К***",
      "я жила тогда в *** (и она назвала город)",
      "кисти Билибина*\nОстался только",
      "Билибина* и Васнецова*",
      "2*3*4",
      "* не курсив *",
      "*начало строки\nи конец*",
    ]) {
      expect(hasItalic(text), text).toBe(false);
      expect(stripItalic(text)).toBe(text);
      expect(italicRuns(text)).toEqual([{ text, italic: false }]);
    }
  });

  it("strips marks to plain words", () => {
    expect(stripItalic("убежать от *его* зубов, *он* в *неё* вошёл")).toBe("убежать от его зубов, он в неё вошёл");
    expect(stripItalic(null)).toBe(null);
    expect(stripItalic("")).toBe("");
  });

  it("toggles a selection, line by line, and back", () => {
    const text = "от его зубов";
    const on = toggleItalic(text, 3, 7); // "его " with the trailing space
    expect(on.value).toBe("от *его* зубов");
    expect(on.value.slice(on.start, on.end)).toBe("*его*");
    const off = toggleItalic(on.value, on.start, on.end);
    expect(off.value).toBe(text);
    const offInside = toggleItalic(on.value, 4, 7);
    expect(offInside.value).toBe(text);

    expect(toggleItalic("раз\n\nдва", 0, 8).value).toBe("*раз*\n\n*два*");
    expect(toggleItalic("раз", 1, 1).value).toBe("раз");
  });

  it("puts a pasted document's italics onto the plain paste", () => {
    const plain = "Гонит сердце по жилам стук, музыка жизни\r\nубежать от его зубов нельзя, он в неё вошёл.";
    const runs = [
      { text: "Гонит сердце по жилам стук, ", italic: false },
      { text: "музыка", italic: true },
      { text: " жизни убежать от ", italic: false },
      { text: "его", italic: true },
      { text: " зубов нельзя, ", italic: false },
      { text: "он", italic: true },
      { text: " в ", italic: false },
      { text: "неё", italic: true },
      { text: " вошёл. ", italic: false },
    ];
    expect(overlayItalic(plain, runs)).toBe(
      "Гонит сердце по жилам стук, *музыка* жизни\nубежать от *его* зубов нельзя, *он* в *неё* вошёл.",
    );
  });

  it("marks an italic stretch over a line break line by line, never inside a word", () => {
    expect(overlayItalic("раз два\nтри четыре", [
      { text: "раз ", italic: false },
      { text: "два три", italic: true },
      { text: " четыре", italic: false },
    ])).toBe("раз *два*\n*три* четыре");
    expect(overlayItalic("пока", [{ text: "по", italic: false }, { text: "ка", italic: true }])).toBe(null);
    expect(overlayItalic("текст", [{ text: "текст", italic: false }])).toBe(null);
  });
});

describe("a take stays current when words are made italic", () => {
  it("fingerprints the plain words, as the database does", async () => {
    const { voiceFingerprint } = await import("./author/voice/rules");
    expect(await voiceFingerprint("Первый *курсив* бок.")).toBe(await voiceFingerprint("Первый курсив бок."));
    // scripts/local-supabase/checks.sql expects the same value from boks_voice_fingerprint.
    expect(await voiceFingerprint("Первый *курсив* бок.")).toBe("c49671bbb41d9aff");
  });
});

describe("formatted runs to marks", () => {
  it("joins italic runs and keeps spaces outside the marks", () => {
    expect(markRuns([
      { text: "убежать от ", italic: false },
      { text: "его ", italic: true },
      { text: "зубов", italic: false },
    ])).toBe("убежать от *его* зубов");
    expect(markRuns([{ text: "два ", italic: true }, { text: "слова", italic: true }, { text: ".", italic: false }])).toBe("*два слова*.");
  });

  it("leaves italics inside a word plain", () => {
    expect(markRuns([{ text: "по", italic: false }, { text: "ка", italic: true }])).toBe("пока");
    expect(markRuns([{ text: "по", italic: true }, { text: "ка", italic: false }])).toBe("пока");
  });

  it("reads a Word document's italics", () => {
    const xml = `<w:document><w:body>
      <w:p><w:r><w:t xml:space="preserve">Прошу обратить внимание на употребление </w:t></w:r><w:r><w:rPr><w:i/><w:iCs/></w:rPr><w:t>знаков</w:t></w:r><w:r><w:t>.</w:t></w:r></w:p>
      <w:p><w:r><w:rPr><w:iCs/></w:rPr><w:t>Не курсив</w:t></w:r><w:r><w:rPr><w:i w:val="0"/></w:rPr><w:t xml:space="preserve"> и это</w:t></w:r></w:p>
    </w:body></w:document>`;
    expect(docxXmlToText(xml)).toBe("Прошу обратить внимание на употребление *знаков*.\n\nНе курсив и это");
  });
});
