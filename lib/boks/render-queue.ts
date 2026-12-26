import { cpus, loadavg } from "node:os";

/** Thrown instead of drawing; the routes answer 503 with Retry-After. */
export class CurtainBusyError extends Error {
  constructor(reason = "Curtain render queue is full") {
    super(reason);
  }
}

type Options = {
  /** How many may wait or draw at once; the next is refused. */
  limit: number;
  /** True while the machine has no room for drawing at all. */
  overloaded: () => boolean;
  /** How long to rest after a drawing that took this many milliseconds. */
  restFor: (tookMs: number) => number;
  sleep?: (ms: number) => Promise<unknown>;
  now?: () => number;
};

/**
 * Pictures drawn on request (link cards, book cards, визитки), one at a time,
 * with a rest after each as long as the drawing itself.
 *
 * Drawing is pure computation: one at a time per process still means two at
 * once, both cores of the server, because the app runs as two copies. That
 * closed the site on 2026-12-26, when 191 boks had new covers and something
 * asked for all their posters. With the rest a copy spends at most half of one
 * core on pictures, both together at most half of the server, whoever asks:
 * a messenger, a crawler, our own job.
 */
export function createRenderQueue({ limit, overloaded, restFor, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), now = () => performance.now() }: Options) {
  let queued = 0;
  let tail: Promise<unknown> = Promise.resolve();
  return function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
    if (queued >= limit) return Promise.reject(new CurtainBusyError());
    if (overloaded()) return Promise.reject(new CurtainBusyError("The server is overloaded"));
    queued += 1;
    let took = 0;
    const run = tail.then(async () => {
      const started = now();
      try {
        return await work();
      } finally {
        took = now() - started;
        queued -= 1;
      }
    });
    // The caller has its picture at once; only the next drawing waits.
    tail = run.catch(() => undefined).then(() => sleep(restFor(took)));
    return run;
  };
}

/**
 * One-minute load per core above which nothing is drawn: stored pictures are
 * still served, a missing one answers 503 and is asked for again. The host's
 * load is what a container sees too.
 */
export const overloadedLoadPerCore = 1.25;

/** `deploy/previews.mjs` runs copies of the app on a laptop only to draw: no rest, no load check. */
const unlimited = () => globalThis.process?.env?.BOKS_RENDER_UNLIMITED === "1";

export const drawInTurn = createRenderQueue({
  // Six drawings with their rests take about as long as the twelve before them.
  limit: 6,
  overloaded: () => !unlimited() && loadavg()[0] / Math.max(1, cpus().length) > overloadedLoadPerCore,
  restFor: (tookMs) => (unlimited() ? 0 : Math.min(tookMs, 5000)),
});
