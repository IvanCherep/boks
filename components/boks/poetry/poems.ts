import type { PoemManifest } from "@/lib/boks/poetry/manifest";
import { readPoemManifest } from "@/lib/boks/poetry/format-version";
import { isSeriesHidden, liveSeriesManifestFor, registryManifestFor, seriesRegistry } from "@/components/boks/series/live-series";

/**
 * Which boks are read as immersive poems: the Series registry says
 * (`docs/series-registry.md`). Nothing is listed here any more - a poem opens
 * because the registry has it published, with its manifest's address
 * (`/poetry/<slug>/manifest.json` for a classic in this repository,
 * `/l/<token>/f/manifest.json` for a living author's, in storage).
 */

/**
 * The poem's manifest, or none: the registry, or an author's own section
 * (`live-series.ts`) published since the registry last answered. A Series the team hid (Studio -> All Series) reads as an
 * ordinary text.
 */
export function poemManifestFor(storyId: string): string | null {
  if (isSeriesHidden(storyId)) return null;
  return registryManifestFor(storyId) ?? liveSeriesManifestFor(storyId);
}

/** Every catalogued boks read as a poem, as the registry knows them now. */
export function poemStoryIds(): string[] {
  return [...seriesRegistry().pieces.values()].filter((piece) => piece.format === "poem").map((piece) => piece.storyId);
}

/**
 * Every poem the admin sandbox can open: the registry's, and "Прощай,
 * немытая Россия", which is not in the catalogue yet and has no boks.
 */
export const sandboxOnlyPoems: readonly string[] = ["/poetry/farewell-russia/manifest.json"];

export function sandboxPoems(): string[] {
  return [...new Set([...sandboxOnlyPoems, ...poemStoryIds().map((id) => registryManifestFor(id)!).filter(Boolean)])];
}

export async function loadPoemManifest(url: string): Promise<PoemManifest> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Poem manifest ${url}: ${response.status}`);
    return readPoemManifest(await response.json());
  } finally {
    clearTimeout(timeout);
  }
}
