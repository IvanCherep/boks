/**
 * Takes the Series registry as the site serves it (`get_boks_series_registry`)
 * into components/boks/series/registry-snapshot.json, which the build puts in
 * the page and the server (`registry-snapshot.ts`). Not in git: it names
 * published Series' folders.
 *
 *   BOKS_ANON_KEY=... npx tsx --tsconfig tsconfig.json scripts/series-registry/snapshot.mts
 *   BOKS_REGISTRY_ORIGIN=http://127.0.0.1:54321 ...     the local stack (its REST is at /rest/v1)
 *
 * deploy/release.sh runs it before the checks and the build, and refuses to
 * build without it.
 */
import { writeFileSync } from "node:fs";
import { readSeriesRegistry } from "@/components/boks/series/live-series";

const origin = (process.env.BOKS_REGISTRY_ORIGIN ?? "https://tryboks.com").replace(/\/+$/, "");
const key = process.env.BOKS_ANON_KEY;
if (!key) { console.error("BOKS_ANON_KEY is not set"); process.exit(2); }
const out = process.env.BOKS_SNAPSHOT_OUT ?? "components/boks/series/registry-snapshot.json";

const response = await fetch(`${origin}/rest/v1/rpc/get_boks_series_registry`, {
  method: "POST",
  headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: "{}",
  signal: AbortSignal.timeout(20_000),
});
if (!response.ok) { console.error(`registry: ${response.status} ${await response.text()}`); process.exit(1); }
const answer = await response.json();
const registry = readSeriesRegistry(answer);
if (registry.pieces.size === 0 || registry.sections.length === 0) {
  console.error(`registry answered ${registry.pieces.size} pieces and ${registry.sections.length} sections: refusing an empty snapshot`);
  process.exit(1);
}
writeFileSync(out, `${JSON.stringify(answer)}\n`);
console.log(`series snapshot: ${registry.pieces.size} pieces, ${registry.sections.length} sections, ${registry.hidden.size} hidden → ${out}`);
