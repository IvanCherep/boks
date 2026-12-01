import type { PoemManifest } from "@/lib/boks/poetry/manifest";

/**
 * The poem format's version, and the one door every manifest comes in by.
 *
 * A Series is a sealed package (`docs/series-registry.md`): its manifest is
 * written once and never rewritten, so a piece made today must open the same
 * way in five years. Each manifest says which format it was written in
 * (`formatVersion`; every manifest written before 2026-12-01 has none and is
 * version 1). This player reads every version up to `poemFormatVersion`:
 * an older one is brought up to date in memory by the upgrades below, one
 * version at a time; a newer one is refused, since guessing would show it
 * wrong.
 *
 * Changing the format means: raise `poemFormatVersion` (and the number
 * `lib/boks/poetry/build-manifest.mjs` writes), add `poemUpgrades[old]`
 * turning an old manifest into the new shape so it looks exactly as before,
 * and run the golden frames (`docs/series-golden.md`) against the last
 * baseline. Never edit the stored files instead.
 */
export const poemFormatVersion = 1;

type RawManifest = Record<string, unknown>;
type Upgrade = (manifest: RawManifest) => RawManifest;

/** `poemUpgrades[n]` turns a version-n manifest into version n + 1. Pure. */
export const poemUpgrades: Readonly<Record<number, Upgrade>> = {};

/** A manifest written for a newer player than this one. */
export class NewerPoemFormatError extends Error {
  constructor(readonly version: number, readonly supported: number) {
    super(`Poem manifest format ${version} is newer than this player reads (${supported})`);
    this.name = "NewerPoemFormatError";
  }
}

/** The version a manifest declares: none means 1. */
export function poemFormatOf(raw: unknown): number {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Poem manifest is not an object");
  const declared = (raw as RawManifest).formatVersion;
  if (declared === undefined) return 1;
  if (typeof declared !== "number" || !Number.isInteger(declared) || declared < 1) {
    throw new Error(`Poem manifest has an invalid formatVersion: ${JSON.stringify(declared)}`);
  }
  return declared;
}

/**
 * A manifest as this player reads it. A current one comes back as the very
 * same object, untouched; an older one is upgraded in memory.
 */
export function readPoemManifest(
  raw: unknown,
  upgrades: Readonly<Record<number, Upgrade>> = poemUpgrades,
  current: number = poemFormatVersion
): PoemManifest {
  let version = poemFormatOf(raw);
  if (version > current) throw new NewerPoemFormatError(version, current);
  let manifest = raw as RawManifest;
  while (version < current) {
    const upgrade = upgrades[version];
    if (!upgrade) throw new Error(`No upgrade from poem format ${version}`);
    manifest = { ...upgrade(manifest), formatVersion: version + 1 };
    version += 1;
  }
  return manifest as unknown as PoemManifest;
}
