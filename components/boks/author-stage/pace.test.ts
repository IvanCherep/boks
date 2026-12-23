import assert from "node:assert/strict";
import { test } from "vitest";
import { Pace } from "./pace";

/** Draws `frames` with a gap that may depend on the pixels asked for. */
function run(pace: Pace, frames: number, gap: (budget: number) => number, start = 0) {
  let now = start;
  let budget = pace.budget(true, now);
  for (let i = 0; i < frames; i++) budget = pace.budget(true, (now += gap(budget)));
  return { budget, now };
}

test("a fast screen keeps every pixel", () => {
  assert.equal(run(new Pace(), 200, () => 16.7).budget, 2_150_000);
});

test("a phone paid per pixel gets fewer and catches up", () => {
  assert.equal(run(new Pace(), 200, (budget) => Math.max(16.7, budget / 40_000)).budget, 600_000);
});

test("a screen held at 30 frames a second is not made softer", () => {
  assert.equal(run(new Pace(), 200, () => 33.3).budget, 2_150_000);
});

test("one hitch or a pause is not a slow phone", () => {
  let n = 0;
  assert.equal(run(new Pace(), 200, () => (++n % 20 ? 16.7 : 180)).budget, 2_150_000);
  const pace = new Pace();
  const { now } = run(pace, 5, () => 16.7);
  assert.equal(pace.budget(true, now + 5000), 2_150_000);
});

test("at rest the cloth is sharper than in motion", () => {
  const pace = new Pace();
  const { now } = run(pace, 40, (budget) => budget / 40_000);
  assert.ok(pace.budget(false, now + 16) > pace.budget(true, now + 32));
});
