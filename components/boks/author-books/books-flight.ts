/**
 * The move between an author's shelf and one of their books, as in the
 * handoff "boks · Книги автора" (2026-12-12, `motion.mjs`): the cover the
 * reader sees, already decoded, flies to its place on the next screen while
 * the rest of the old screen dissolves and the new one appears. Only
 * transform and opacity change, on two layers the browser can composite on
 * its own, so it runs smoothly on slow machines; nothing is captured as a
 * picture and nothing blocks a tap. With reduced motion the screens change
 * at once.
 *
 * In two steps, because the old screen must be read before React replaces
 * it: `depart()` before the change, `arrive()` after it.
 */

type Frame = { left: number; top: number; width: number; height: number };

export type Departure = {
  first: Frame;
  /** How visible the old screen still is (less than 1 when a move is interrupted). */
  out: number;
  /** A copy of the old screen's content, left where it was, to dissolve. */
  ghost: HTMLElement;
  /** A copy of the moving cover. */
  flyer: HTMLElement;
  reversing: boolean;
};

type Active = { stop: () => void; flyer: HTMLElement; incoming: HTMLElement; path: string };

let active: Active | undefined;

const frame = (element: Element): Frame => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ends a move in the air at once, leaving the new screen as it should be. */
export function settleFlight() {
  active?.stop();
}

/**
 * Reads the old screen before it goes: where the cover is (or where the
 * cover of an interrupted move is now) and a copy of the screen to dissolve.
 * Null when there is nothing to move: reduced motion, no cover, or a cover
 * out of sight.
 */
export function depart(main: HTMLElement | null, source: HTMLElement | null, path: string): Departure | null {
  const interrupted = active;
  const reversing = interrupted?.path === path;
  const first = interrupted ? frame(interrupted.flyer) : source ? frame(source) : null;
  const out = interrupted ? Number(getComputedStyle(interrupted.incoming).opacity) || 0 : 1;
  const flying = interrupted?.flyer.cloneNode(true) as HTMLElement | undefined;
  settleFlight();
  if (!main || !source || !first || reducedMotion() || typeof source.animate !== "function") return null;
  if (!first.width || first.top + first.height <= 0 || first.top >= window.innerHeight) return null;

  const bounds = frame(main);
  const ghost = main.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("id");
  for (const element of ghost.querySelectorAll("[id]")) element.removeAttribute("id");
  ghost.querySelector<HTMLElement>(`[data-book="${source.dataset.book}"]`)?.style.setProperty("visibility", "hidden");
  ghost.classList.add("bk-departing");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  Object.assign(ghost.style, { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px` });

  const flyer = flying ?? (source.cloneNode(true) as HTMLElement);
  flyer.removeAttribute("data-book");
  flyer.classList.add("bk-binding--flying");
  flyer.setAttribute("aria-hidden", "true");
  // The picture already on screen: a copy with its own srcset could pick a larger file and fly empty.
  const image = flyer.querySelector("img");
  const shown = source.querySelector("img");
  if (image && shown && !flying) {
    image.removeAttribute("srcset");
    image.removeAttribute("sizes");
    image.removeAttribute("loading");
    image.src = shown.currentSrc || shown.src;
  }
  return { first, out, ghost, flyer, reversing };
}

/** Flies the cover to `target` on the new screen and dissolves the old one into `incoming`. */
export function arrive(departure: Departure, target: HTMLElement | null, incoming: HTMLElement | null, layer: HTMLElement | null, path: string, opening: boolean) {
  if (!target || !incoming || !layer) return;
  const { first, out, ghost, flyer, reversing } = departure;
  const last = frame(target);
  if (!last.width) return;
  const width = Math.max(first.width, last.width);
  const place = (rect: Frame) => `translate3d(${rect.left}px, ${rect.top}px, 0) scale(${rect.width / width})`;
  const distance = Math.hypot(last.left - first.left, last.top - first.top);
  const duration = Math.round((reversing ? 180 : opening ? 300 : 265) + Math.min(138, distance * 0.18));

  flyer.style.width = `${width}px`;
  layer.appendChild(ghost);
  layer.appendChild(flyer);
  target.style.visibility = "hidden";
  document.documentElement.dataset.bkTurn = "";

  const fade = (element: HTMLElement, from: number, to: number, time: number, delay = 0) =>
    element.animate([{ opacity: from }, { opacity: to }], { duration: time, delay, easing: "ease-in-out", fill: "both" });
  const flight = flyer.animate([{ transform: place(first) }, { transform: place(last) }], {
    duration,
    easing: "cubic-bezier(.25,.28,.21,1)",
    fill: "both",
  });
  const effects = [
    flight,
    fade(ghost, out, 0, reversing ? 105 : 155),
    fade(incoming, reversing ? 1 - out : 0, 1, Math.min(duration - 70, 240), reversing ? 0 : 60),
  ];

  // The destination moves if the reader scrolls mid-flight; the cover follows.
  const follow = () => {
    flyer.style.translate = `0 ${target.getBoundingClientRect().top - last.top}px`;
  };
  window.addEventListener("scroll", follow, { passive: true });

  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    if (active?.stop === stop) active = undefined;
    window.removeEventListener("scroll", follow);
    for (const effect of effects) effect.cancel();
    target!.style.removeProperty("visibility");
    ghost.remove();
    flyer.remove();
    delete document.documentElement.dataset.bkTurn;
  }
  active = { stop, flyer, incoming, path };

  // Land only on a cover that can be shown: a larger file still loading keeps the flying copy over it a moment longer.
  flight.finished.then(async () => {
    const image = target.querySelector("img");
    if (image && !image.complete) {
      await Promise.race([image.decode().catch(() => undefined), new Promise((done) => setTimeout(done, 1500))]);
    }
    stop();
  }, stop);
}

if (typeof window !== "undefined") {
  window.addEventListener("resize", settleFlight);
  window.addEventListener("pagehide", settleFlight);
}
