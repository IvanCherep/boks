import { readSeriesRegistry } from "@/components/boks/series/live-series";
import { seriesSnapshot } from "@/components/boks/series/registry-snapshot";
import { authorNameIn } from "@/lib/i18n/latin-name";

export type ClassicRecording = {
  id: string;
  title: string;
  author: string;
  authorEn: string;
  seconds: number;
  cover: string;
  coverFocus: string;
};

const snapshot = readSeriesRegistry(seriesSnapshot);

async function currentRegistry() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return snapshot;

  const rest = globalThis.process?.env?.BOKS_INTERNAL_REST_URL || `${url}/rest/v1`;
  try {
    const response = await fetch(`${rest}/rpc/get_boks_series_registry`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      const answer: unknown = await response.json();
      if (answer && typeof answer === "object" && "sections" in answer && Array.isArray(answer.sections)
        && "pieces" in answer && Array.isArray(answer.pieces)) {
        return readSeriesRegistry(answer);
      }
    }
  } catch {
    // A missed request uses the same release snapshot as the Series shelf.
  }
  return snapshot;
}

/** Only public cards in the classics section, in the order the editors chose. */
export async function classicRecordings(): Promise<ClassicRecording[]> {
  const registry = await currentRegistry();
  const ids = registry.sections.find((section) => section.id === "classics")?.storyIds ?? [];
  const recordings: ClassicRecording[] = [];
  for (const id of new Set(ids)) {
    const piece = registry.pieces.get(id);
    if (!piece) continue;
    recordings.push({
      id,
      title: piece.title,
      author: piece.author,
      authorEn: authorNameIn("en", piece.author, registry.latin),
      seconds: piece.durationSeconds,
      cover: piece.cover,
      coverFocus: piece.coverFocus,
    });
  }
  return recordings;
}
