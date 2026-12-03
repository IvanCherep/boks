import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Every cover a card or thumbnail can show has its smaller copies
// (lib/boks/cover-variant.ts). A new cover without them: run
// `node scripts/images/cover-variants.mjs` and commit what it makes.
describe("cover copies", () => {
  for (const dir of ["public/series", "public/covers"]) {
    it(`${dir}: every cover has its .s and .t copy`, () => {
      const files = new Set(fs.readdirSync(path.resolve(dir)));
      const missing = [...files]
        .filter((f) => f.endsWith(".webp") && !/\.[st]\.webp$/.test(f))
        .flatMap((f) => ["s", "t"].map((v) => f.replace(/\.webp$/, `.${v}.webp`)))
        .filter((f) => !files.has(f));
      expect(missing, "run node scripts/images/cover-variants.mjs").toEqual([]);
    });
  }
});
