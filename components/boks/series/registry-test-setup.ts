import { readSeriesRegistry, setSeriesRegistry } from "@/components/boks/series/live-series";
import fixture from "@/components/boks/series/registry-fixture.json";

/**
 * Every test starts from the same Series registry (`registry-fixture.json`):
 * the code lists as they were on 2026-12-02, with fake folders for living
 * authors. The site's own registry comes from the database; tests never read
 * a snapshot or the network.
 */
export const fixtureRegistry = () => readSeriesRegistry(fixture);
setSeriesRegistry(fixtureRegistry());
