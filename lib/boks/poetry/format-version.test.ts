import { readdirSync, readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NewerPoemFormatError, poemFormatOf, poemFormatVersion, readPoemManifest } from "@/lib/boks/poetry/format-version";
import { poemManifestFormatVersion } from "@/lib/boks/poetry/build-manifest.mjs";

describe("poem format version", () => {
  it("reads a manifest with no version as version 1", () => {
    expect(poemFormatOf({ title: "x" })).toBe(1);
  });

  it("hands a current manifest back untouched, as the same object", () => {
    const manifest = { title: "x", formatVersion: poemFormatVersion };
    expect(readPoemManifest(manifest)).toBe(manifest);
    const old = { title: "y" };
    expect(readPoemManifest(old)).toBe(old);
    expect(old).toEqual({ title: "y" });
  });

  it("refuses a manifest written for a newer player", () => {
    expect(() => readPoemManifest({ formatVersion: poemFormatVersion + 1 })).toThrow(NewerPoemFormatError);
  });

  it("refuses nonsense", () => {
    expect(() => readPoemManifest(null)).toThrow();
    expect(() => readPoemManifest([])).toThrow();
    expect(() => readPoemManifest({ formatVersion: 0 })).toThrow();
    expect(() => readPoemManifest({ formatVersion: "2" })).toThrow();
  });

  it("upgrades one version at a time, in memory only", () => {
    const stored = { formatVersion: 1, veil: 1 };
    const upgrades = {
      1: (m: Record<string, unknown>) => ({ ...m, veil: 2 }),
      2: (m: Record<string, unknown>) => ({ ...m, textScale: 1 }),
    };
    expect(readPoemManifest(stored, upgrades, 3)).toEqual({ formatVersion: 3, veil: 2, textScale: 1 });
    expect(stored).toEqual({ formatVersion: 1, veil: 1 });
    expect(() => readPoemManifest(stored, {}, 2)).toThrow(/No upgrade from poem format 1/);
  });

  it("is the version new manifests are written with", () => {
    expect(poemManifestFormatVersion).toBe(poemFormatVersion);
  });

  it("opens every shipped classic", () => {
    const root = "public/poetry";
    const folders = readdirSync(root).filter((name) => existsSync(`${root}/${name}/manifest.json`));
    expect(folders.length).toBeGreaterThan(20);
    for (const name of folders) {
      expect(() => readPoemManifest(JSON.parse(readFileSync(`${root}/${name}/manifest.json`, "utf8"))), name).not.toThrow();
    }
  });
});
