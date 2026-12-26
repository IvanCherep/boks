import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { phaseList, sweepStale } from "./curtain.mjs";

const day = 24 * 60 * 60 * 1000;

describe("curtain job", () => {
  it("lays 300 frames", () => {
    const seconds = [...(phaseList("/p") as string).matchAll(/duration ([\d.]+)/g)].reduce((sum, match) => sum + Number(match[1]), 0);
    expect(seconds).toBeCloseTo(10, 3);
  });
  it("keeps a file of another key for two days, then lets it go", () => {
    const first = sweepStale({}, ["a.mp4"], 5 * day);
    expect(first).toEqual({ gone: [], kept: { "a.mp4": 5 * day } });
    expect(sweepStale(first.kept, ["a.mp4"], 6 * day).gone).toEqual([]);
    expect(sweepStale(first.kept, ["a.mp4"], 7 * day)).toEqual({ gone: ["a.mp4"], kept: {} });
  });
  it("forgets a file that is current again, as after a rollback", () => {
    expect(sweepStale({ "a.mp4": 0 }, [], 9 * day)).toEqual({ gone: [], kept: {} });
  });
});

/** Runs the guard's own rules over a list of [cpu, ms] samples, 15 s apart. */
function replay(samples: number[][]) {
  const file = join(mkdtempSync(join(tmpdir(), "overload-")), "load.log");
  writeFileSync(file, samples.map(([cpu, ms], index) => `${index} ${cpu} ${ms}\n`).join(""));
  return execFileSync("bash", ["deploy/ops/overload.sh", "--replay", file], { encoding: "utf8" }).trim().split("\n").filter(Boolean);
}
const hot = [98, 1500], calm = [5, 30], cron = [70, 65];

describe("overload guard", () => {
  it("closes after three hot samples and opens although cron spikes every minute", () => {
    // 2026-12-26: this pattern kept the page up for good.
    const minute = [cron, calm, calm, calm];
    expect(replay([hot, hot, hot, ...minute, ...minute, ...minute, ...minute])).toEqual(["2 on", "13 off"]);
  });
  it("stays closed while the load is real", () => {
    expect(replay([hot, hot, hot, calm, calm, hot, hot, calm, calm, calm, calm, calm, calm, hot, hot])).toEqual(["2 on"]);
  });
  it("does not close for a spike a minute, nor for a slow answer on an idle server", () => {
    expect(replay(Array.from({ length: 40 }, (_, index) => (index % 4 ? calm : [96, 100])))).toEqual([]);
    expect(replay([[10, 5000], [10, 5000], [10, 5000], [10, 5000]])).toEqual([]);
  });
});
