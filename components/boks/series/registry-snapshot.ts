/**
 * The Series registry as it was when this build was made
 * (`scripts/series-registry/snapshot.mts`, run by `deploy/release.sh`).
 *
 * Not a list kept by hand: a copy of `get_boks_series_registry()` taken at
 * build time, so the first paint, and the server (link previews, curtains),
 * know every Series without waiting for the network. The live answer
 * (`live-series.ts`) replaces it as soon as it arrives, so a Series hidden
 * in Studio after the build is hidden all the same.
 *
 * The file is generated and not in git: it names published Series' folders.
 * A build without it still works, only the first paint waits. Tests never
 * read it; they set their own registry (`registry-fixture.json`).
 */
let files: Record<string, unknown> = {};
try {
  files = import.meta.glob("./registry-snapshot.json", { eager: true, import: "default" });
} catch {
  // Outside Vite (a node script): no snapshot.
}

export const seriesSnapshot: unknown = import.meta.env?.MODE === "test" ? null : (Object.values(files)[0] ?? null);
