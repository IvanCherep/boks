import { describe, expect, it } from "vitest";
import { CurtainBusyError, createRenderQueue } from "./render-queue";

const calm = () => false;
/** A clock moved only by the drawings and the rests. */
function stand(options: Partial<Parameters<typeof createRenderQueue>[0]> = {}) {
  let time = 0;
  const log: string[] = [];
  const queue = createRenderQueue({
    limit: 6, overloaded: calm, restFor: (ms) => ms, now: () => time,
    sleep: async (ms) => { log.push(`rest ${ms}`); time += ms; },
    ...options,
  });
  const draw = (name: string, ms: number) => queue(async () => { log.push(`draw ${name} at ${time}`); await Promise.resolve(); time += ms; return name; });
  return { queue, draw, log };
}

describe("render queue", () => {
  it("rests after a drawing as long as the drawing took", async () => {
    const { draw, log } = stand();
    expect(await Promise.all([draw("a", 100), draw("b", 40), draw("c", 10)])).toEqual(["a", "b", "c"]);
    expect(log.slice(0, 5)).toEqual(["draw a at 0", "rest 100", "draw b at 200", "rest 40", "draw c at 280"]);
  });
  it("hands the picture over before the rest", async () => {
    const { queue } = stand({ sleep: () => new Promise(() => undefined) });
    expect(await queue(async () => "picture")).toBe("picture");
  });
  it("refuses past its limit and takes more once there is room", async () => {
    const { draw } = stand({ limit: 2 });
    const first = [draw("a", 1), draw("b", 1)];
    await expect(draw("c", 1)).rejects.toBeInstanceOf(CurtainBusyError);
    await Promise.all(first);
    expect(await draw("d", 1)).toBe("d");
  });
  it("draws nothing while the server is overloaded", async () => {
    let hot = true;
    const { draw, log } = stand({ overloaded: () => hot });
    await expect(draw("a", 1)).rejects.toBeInstanceOf(CurtainBusyError);
    expect(log).toEqual([]);
    hot = false;
    expect(await draw("a", 1)).toBe("a");
  });
  it("goes on after a drawing that failed", async () => {
    const { queue, draw } = stand();
    await expect(queue(async () => { throw new Error("broken"); })).rejects.toThrow("broken");
    expect(await draw("b", 1)).toBe("b");
  });
});
