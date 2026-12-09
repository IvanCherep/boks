import { describe, expect, it } from "vitest";
import { buildPoemManifest, italicWords, stripItalicMarks } from "@/lib/boks/poetry/build-manifest.mjs";
import { hasItalic, stripItalic } from "../italic";

/** An alignment of `text`, one character every 50 ms. */
function alignmentOf(text: string) {
  const characters = [...text];
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => i * 0.05),
    character_end_times_seconds: characters.map((_, i) => i * 0.05 + 0.05),
  };
}

const scene = { id: "a", image: "a.webp", lines: 2, safeZones: [{ x: 0, y: 0, width: 1, height: 0.2 }], transitionMs: 1000 };

describe("italics in a Series", () => {
  it("reads the same marks as the site", () => {
    for (const line of ["убежать от *его* зубов", "* * *", "К***", "Билибина* и *он*", "*два слова* — и *всё*."]) {
      expect(stripItalicMarks(line)).toBe(stripItalic(line));
      expect(italicWords(line).some(Boolean)).toBe(hasItalic(line));
    }
  });

  it("flags each counted word, dashes left out", () => {
    expect(italicWords("убежать от *его* зубов нельзя, *он* в *неё* вошёл.")).toEqual([false, false, true, false, false, true, false, true, false]);
    expect(italicWords("*сладко, сладко* — и всё")).toEqual([true, true, false, false]);
  });

  it("marks the tokens and keeps the words plain", () => {
    const lines = ["убежать от *его* зубов нельзя,", "*он* в *неё* вошёл."];
    const plain = lines.map(stripItalic).join("\n");
    const { manifest } = buildPoemManifest({
      slug: "t",
      alignment: alignmentOf(plain),
      lines,
      sceneMap: { version: 1, title: "t", author: "a", language: "ru", palette: {}, scenes: [scene] },
      files: { audio: "a.mp3", theme: null, image: (name: string) => name },
    });
    const tokens = manifest.lines.flatMap((line: { tokens: { text: string; italic?: true }[] }) => line.tokens);
    expect(tokens.filter((token: { italic?: true }) => token.italic).map((token: { text: string }) => token.text)).toEqual(["его", "он", "неё"]);
    expect(tokens.map((token: { text: string }) => token.text).join(" ")).toBe(plain.replace("\n", " "));
  });

  it("takes the asterisks off a token when the alignment was made of the marked text", () => {
    const lines = ["от *его зубов* нельзя"];
    const { manifest } = buildPoemManifest({
      slug: "t",
      alignment: alignmentOf(lines[0]),
      lines,
      sceneMap: { version: 1, title: "t", author: "a", language: "ru", palette: {}, scenes: [{ ...scene, lines: 1 }] },
      files: { audio: "a.mp3", theme: null, image: (name: string) => name },
    });
    expect(manifest.lines[0].tokens.map((token: { text: string; italic?: true }) => `${token.text}${token.italic ? "/i" : ""}`)).toEqual(["от", "его/i", "зубов/i", "нельзя"]);
  });
});
