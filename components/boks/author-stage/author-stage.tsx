"use client";
import { paintRibbon } from "./ribbon";
import { ribbonPose, tabEnd } from "./tieback";

import { useEffect, useLayoutEffect, useRef } from "react";
import {
  authorTie,
  authorShape,
  curtainEdgeAt,
  beyondWing,
  velvetBounds,
} from "./curtain-shape";
import { Drape, H, type Hold } from "./drape";
import { duration, openingAt, travelAt } from "./cue";
import type { Curtain } from "./curtain-gl";

/**
 * The first screen of an author's page as a stage (design v157,
 * 2026-12-23). A red velvet curtain, gathered by the yellow boks
 * ribbon, opens on the author's black-and-white portrait. The reader can take
 * the ribbon or the cloth and draw it themselves; a press on the ribbon, or
 * Enter, Space, the arrows, Home and End, opens and closes it.
 *
 * An author with no photo keeps the curtain closed: the name stands on the
 * velvet and nothing moves. Then no WebGL is loaded at all.
 *
 * Light on purpose: one 48 KB velvet texture, a few KB of ribbon, and a
 * shader that draws only when the curtain moves - no loop, no video, no
 * pre-rendered phases. The WebGL module loads after first paint; until then,
 * the same velvet is clipped by CSS. Canvas 2D takes over without WebGL.
 */
const seen = new Set<string>();
const drawn = new Set<string>();
/** The cloth's module, asked for with the first render: by the effect it is on its way. */
let clothModule: Promise<typeof import("./curtain-gl")> | null = null;
const loadCloth = () =>
  (clothModule ??= import("./curtain-gl").catch((error) => {
    clothModule = null;
    throw error;
  }));
/**
 * How long the opening waits for the drawn cloth. Prepared, it opens smoothly;
 * past this the CSS cloth opens instead and the drawn one takes over at rest,
 * never in mid-motion, where its first frame cost half a second on a phone.
 */
const clothPatience = 900;
const clip = (value: number) => Math.min(1, Math.max(0, value));
const edgeSamples = [
  0, 0.16, 0.32, 0.42, 0.47, 0.5, 0.53, 0.57, 0.6, 0.63, 0.69, 0.81, 0.92, 1,
];

type Pull = {
  id: number;
  owner: Element;
  origin?: { x: number; y: number };
  x: number;
  y: number;
  at: number;
  anchor: number;
  last: number;
  time: number;
  velocity: number;
  moved: boolean;
};

export function AuthorStage({
  photo,
  focus,
  toWorks,
  curtainLabel,
  ribbonHint,
  scrollRoot,
  libraryId,
  startOpen = false,
}: {
  /** The curtain was opened already in this visit (back from the author's books): no intro. */
  startOpen?: boolean;
  /** The author's photo; none keeps the curtain closed. */
  photo?: string | null;
  focus?: string;
  toWorks: string;
  curtainLabel: string;
  ribbonHint: string;
  /** The scrolling layer the stage sits in, for "To the boks". */
  scrollRoot: React.RefObject<HTMLElement | null>;
  libraryId: string;
}) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ribbon = useRef<HTMLButtonElement>(null);
  const locked = !photo;
  if (!locked && typeof window !== "undefined") loadCloth().catch(() => {});

  const instance = photo || "";
  // One controller for the life of the stage; React only renders the markup.
  const control = useRef<{ open: (instant?: boolean) => void } | null>(null);

  // Before paint: the curtain stands where it starts, so it never jumps.
  useLayoutEffect(() => {
    const node = stage.current;
    if (!node) return;
    const width = node.clientWidth;
    const height = node.clientHeight;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start =
      locked || (!startOpen && drawn.has(instance))
        ? 0
        : !reduced &&
            !startOpen &&
            !seen.has(instance) &&
            (scrollRoot.current?.scrollTop ?? 0) < 40
          ? 0
          : 1;
    ribbon.current?.setAttribute("aria-pressed", String(start === 1));
    paint(node, start, width, height);
  }, [locked, photo, instance, scrollRoot, startOpen]);

  useEffect(() => {
    const node = stage.current;
    const cloth = canvas.current;
    const band = ribbon.current;
    if (!node) return;
    if (locked) {
      const still = new ResizeObserver(() =>
        paint(node, 0, node.clientWidth, node.clientHeight),
      );
      still.observe(node);
      return () => still.disconnect();
    }
    if (!cloth) return;
    let width = node.clientWidth;
    let height = node.clientHeight;
    let opening = Number(node.dataset.opening ?? 1);
    let target = opening;
    let animation = 0;
    let inView = true;
    let needsPaint = false;
    let lastScroll = -Infinity;
    let resumeTimer = 0;
    let introTimer = 0,
      fallback = 0;
    let interrupted = !!photo && !startOpen && drawn.has(instance);
    let suppressClick = false;
    let pull: Pull | null = null;
    let curtain: Curtain | null = null;
    let disposed = false;
    // The drawn cloth is prepared; it has taken over from the CSS one.
    let clothPrepared = false;
    let clothDrawn = false;
    let clothSettled = () => {};
    const clothReady = new Promise<void>((resolve) => { clothSettled = resolve; });
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    let rig = new Drape(width, height, opening);
    let lastDraw = performance.now();
    let hold: Hold | undefined;

    const project = () => {
      needsPaint = !inView;
      if (needsPaint) return;
      paint(node, opening, width, height, rig);
      if (clothDrawn) curtain?.render(rig, opening);
    };
    /** Only at rest: the first draw is the dearest, the driver finishes the program for it. */
    const takeOver = () => {
      if (!clothPrepared || clothDrawn || animation || pull) return;
      clothDrawn = true;
      project();
      requestAnimationFrame(clothSettled);
    };
    const draw = (open: number, instant = false, now = performance.now()) => {
      const dt = Math.max(0, now - lastDraw) / 1000;
      lastDraw = now;
      opening = clip(open);
      if (instant || motion.matches || (dt > 0.3 && !pull)) rig.reset(opening);
      else rig.tick(opening, dt, pull?.moved ? hold : undefined);
      project();
    };
    const resize = new ResizeObserver(() => {
      if (width === node.clientWidth && height === node.clientHeight) return;
      width = node.clientWidth;
      height = node.clientHeight;
      if (!width || !height) return;
      rig = new Drape(width, height, opening);
      project();
    });
    resize.observe(node);

    const stop = () => {
      cancelAnimationFrame(animation);
      window.clearTimeout(resumeTimer);
      window.clearTimeout(introTimer);
      window.clearTimeout(fallback);
      animation = 0;
    };

    // While a page scroll has momentum, leave the last composed frame alone.
    // No layout reads in the scroll listener. A grab always retains priority.
    const onScroll = (event: Event) => {
      if (!inView || pull) return;
      if (event.target === document || (event.target instanceof Element && event.target.contains(node))) {
        lastScroll = performance.now();
      }
    };
    const deferWhileScrolling = (next: FrameRequestCallback) => {
      const wait = lastScroll + 100 - performance.now();
      if (pull || wait <= 0) return false;
      resumeTimer = window.setTimeout(() => {
        animation = requestAnimationFrame(next);
      }, wait);
      return true;
    };
    const settle = () => {
      if (deferWhileScrolling(settle)) return;
      draw(opening);
      animation = rig.moving ? requestAnimationFrame(settle) : 0;
      takeOver();
    };

    const ease = (
      to: number,
      duration: number,
      automatic = false,
      tension = 0,
    ) => {
      stop();
      target = to;
      band?.setAttribute("aria-pressed", String(target === 1));
      const from = opening;
      if (!inView || !duration || motion.matches) {
        draw(to, true);
        takeOver();
        return;
      }
      if (Math.abs(from - to) < 0.001) {
        draw(to);
        settle();
        return;
      }
      let started = performance.now();
      lastDraw = started;
      let paused = false;
      const speedIn = Math.min(
        2.0,
        Math.max(
          0,
          (Math.sign(to - from) * tension * duration) /
            Math.max(1, Math.abs(to - from) * width * 0.85),
        ),
      );
      const tick = (now: number) => {
        if (deferWhileScrolling(tick)) {
          paused = true;
          return;
        }
        if (paused) {
          // Resume from the visible pose, excluding the time spent scrolling.
          started += now - lastDraw;
          lastDraw = now;
          paused = false;
        }
        const t = clip((now - started) / duration);
        // Accelerates and settles with zero speed at either end.
        const progress = automatic
          ? openingAt((t * duration) / 1000)
          : travelAt(t) + speedIn * t * (1 + 4 * t) * (1 - t) ** 4;
        draw(from + (to - from) * progress, false, now);
        animation = requestAnimationFrame(t < 1 ? tick : settle);
      };
      animation = requestAnimationFrame(tick);
    };

    const go = (to: number, tension?: number) => {
      interrupted = true;
      if (photo) {
        if (to === 0) drawn.add(instance);
        else drawn.delete(instance);
      }
      const speed = Math.abs(tension ?? 0);
      const travel = Math.abs(to - opening);
      const time = 175 + 940 * Math.sqrt(travel);
      ease(to, time / (1 + Math.min(0.52, speed * 0.19)), false, tension);
    };
    control.current = {
      open: (instant) => {
        interrupted = true;
        if (target === 1 && opening === 1) return;
        if (instant) ease(1, 0);
        else go(1);
      },
    };

    const onRibbonClick = (event: MouseEvent) => {
      if (event.detail && suppressClick) {
        suppressClick = false;
        return;
      }
      go(target === 1 ? 0 : 1);
    };
    const onRibbonKey = (event: KeyboardEvent) => {
      const next = (
        {
          ArrowLeft: 1,
          ArrowRight: 0,
          Home: 1,
          End: 0,
        } as Record<string, number>
      )[event.key];
      if (next === undefined) return;
      event.preventDefault();
      go(next);
    };
    band?.addEventListener("click", onRibbonClick);
    band?.addEventListener("keydown", onRibbonKey);

    const axis = (event: PointerEvent) => event.clientX;
    const cross = (event: PointerEvent) => event.clientY;
    const onCurtainSurface = (event: PointerEvent) => {
      const element = event.target as Element;
      if (band?.contains(element)) return true;
      if (element.closest("button,a")) return false;
      const rect = node.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = (event.clientY - rect.top) / rect.height;
      return x < rig.edge(y);
    };
    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || pull) return;
      suppressClick = false;
      if (!onCurtainSurface(event)) return;
      const owner = band?.contains(event.target as Node) ? band : node;
      if (opening < 0.7 && !interrupted) target = 0;
      interrupted = true;
      stop();
      lastDraw = performance.now();
      const bounds = node.getBoundingClientRect();
      const at =
        owner === band
          ? authorTie(width, height, opening)
          : clip((event.clientY - bounds.top) / bounds.height);
      // Match the equilibrium travel, not an instantaneous speed-dependent
      // offset, when catching the moving curtain halfway through the cue.
      const start = curtainEdgeAt(opening, width, height, at);
      const edgeAt =
        owner === band ? tabEnd(width, height, opening, start) : start;
      hold =
        owner === band
          ? { u: 1, v: at }
          : rig.panels[0].grab(
              event.clientX - bounds.left,
              event.clientY - bounds.top,
            );
      pull = {
        id: event.pointerId,
        owner,
        origin: hold.grip ? { x: hold.grip.x, y: hold.grip.y } : undefined,
        x: axis(event),
        y: cross(event),
        at,
        anchor: edgeAt,
        last: axis(event),
        time: event.timeStamp,
        velocity: 0,
        moved: false,
      };
      if (owner === band) {
        node.dataset.contact = "";
        project();
      }
      owner.setPointerCapture(event.pointerId);
      if (rig.moving) animation = requestAnimationFrame(settle);
    };
    const onMove = (event: PointerEvent) => {
      if (!pull || pull.id !== event.pointerId) return;
      const dx = pull.x - axis(event);
      const dy = cross(event) - pull.y;
      // A vertical swipe scrolls the page; only a sideways one takes the cloth.
      if (!pull.moved && Math.abs(dx) < Math.max(6, Math.abs(dy))) return;
      if (!pull.moved) {
        stop();
        pull.moved = true;
        node.dataset.dragging = "";
      }
      const elapsed = Math.max(1, event.timeStamp - pull.time);
      const memory = Math.exp(-elapsed / 32);
      pull.velocity =
        memory * pull.velocity +
        ((1 - memory) * (pull.last - axis(event))) / elapsed;
      pull.last = axis(event);
      pull.time = event.timeStamp;

      // Invert the drape at the actual grab height. The hem travels less than the tie.
      let lo = 0,
        hi = 1;
      for (let k = 0; k < 14; k++) {
        const v = (lo + hi) / 2;
        const edge = curtainEdgeAt(
          v,
          width,
          height,
          pull.owner === band ? authorTie(width, height, v) : pull.at,
        );
        if (
          (pull.owner === band ? tabEnd(width, height, v, edge) : edge) >
          pull.anchor - dx
        )
          lo = v;
        else hi = v;
      }
      if (hold?.grip && pull.origin) {
        hold.grip.x = pull.origin.x - dx / height;
        hold.grip.y = pull.origin.y + dy / height;
      } else if (hold) {
        hold.v = authorTie(width, height, (lo + hi) / 2);
        const travel = (lo + hi) / 2;
        const idle = width > height ? 0.019 : 0.032;
        const limit = idle + 0.024 * clip((travel - 0.77) * 5);
        hold.lift = limit * Math.tanh(dy / (height * limit));
      }
      // Coalesce high-rate pen/touch samples. The simulation still substeps
      // at 180 Hz but uploads the mesh no more than once per display frame.
      opening = (lo + hi) * 0.5;
      if (!animation) animation = requestAnimationFrame(settle);
    };
    const onUp = (event: PointerEvent) => {
      if (!pull || pull.id !== event.pointerId) return;
      const held = pull;
      delete node.dataset.contact;
      if (held.moved) draw(opening);
      else if (held.owner === band) project();
      hold = undefined;

      pull = null;
      if (held.owner.hasPointerCapture(event.pointerId))
        held.owner.releasePointerCapture(event.pointerId);
      if (!held.moved) {
        if (event.type !== "pointerup" || Math.abs(held.y - cross(event)) > 8) {
          go(target);
          suppressClick = true;
        } else if (held.owner !== band) go(target === 1 ? 0 : 1);
        return;
      }
      delete node.dataset.dragging;
      suppressClick = true;
      const quick =
        event.timeStamp - held.time < 100 && Math.abs(held.velocity) > 0.38;
      let destination = target;
      if (event.type === "pointerup")
        destination = quick
          ? Number(held.velocity > 0)
          : Number(opening + (target === 1 ? 0.045 : -0.045) >= 0.5);
      go(destination, quick ? held.velocity : 0);
    };
    node.addEventListener("pointerdown", onDown);
    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerup", onUp);
    node.addEventListener("pointercancel", onUp);
    node.addEventListener("lostpointercapture", onUp);

    const onMotion = (event: MediaQueryListEvent) => {
      if (event.matches) {
        if (photo) drawn.delete(instance);
        interrupted = true;
        ease(1, 0);
      }
    };
    const onHidden = () => {
      if (document.hidden && !interrupted && opening < 1) {
        interrupted = true;
        ease(1, 0);
      }
    };
    motion.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", onHidden);

    // Opening never depends on the GPU. Give the portrait a short head
    // start and reveal once per visit, even when a reader returns at y=0.
    seen.add(instance);
    if (startOpen) drawn.delete(instance);
    if (opening < 1 && !interrupted) {
      target = 0;
      const portrait = node.querySelector("img");
      const begin = () => {
        if (disposed || interrupted || introTimer) return;
        introTimer = window.setTimeout(() => {
          if (!interrupted) ease(1, duration(), true, 0.56);
        }, 90);
      };
      const shown = !portrait || portrait.complete
        ? Promise.resolve()
        : Promise.race([
            portrait.decode().catch(() => {}),
            new Promise<void>((resolve) => window.setTimeout(resolve, 300)),
          ]);
      void Promise.all([shown, clothReady]).then(begin);
      fallback = window.setTimeout(begin, clothPatience);
    }
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    // A return to a work can put the stage entirely above the viewport.
    // Defer the GL context until needed, and finish an unseen cue without
    // uploading a single offscreen frame. A manual close stays closed.
    let loading = false;
    const visibility = new IntersectionObserver(([entry]) => {
      const visible = entry.isIntersecting && entry.intersectionRatio > 0;
      if (disposed) return;
      if (!visible) {
        if (inView && !pull) {
          inView = false;
          const rest = interrupted ? target : 1;
          if (animation || opening !== rest) ease(rest, 0);
          interrupted = true;
        }
        return;
      }
      inView = true;
      // Reuse the settled canvas when scrolling back up. Repaint only if
      // there was a resize or a still-moving curtain finished off screen.
      if (needsPaint) project();
      if (loading || curtain) return;
      loading = true;
      loadCloth()
        .then(({ createCurtain }) => {
          if (disposed || !inView) return;
          const made = createCurtain(cloth);
          if (!made) return clothSettled();
          curtain = made;
          void made.ready.then(() => {
            if (disposed) return;
            clothPrepared = true;
            takeOver();
          });
        })
        .catch(() => clothSettled() /* Keep the CSS cloth. */)
        .finally(() => { loading = false; });
    }, { threshold: 0.001 });
    visibility.observe(node);

    return () => {
      disposed = true;
      stop();
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("scroll", onScroll, true);
      band?.removeEventListener("click", onRibbonClick);
      band?.removeEventListener("keydown", onRibbonKey);
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerup", onUp);
      node.removeEventListener("pointercancel", onUp);
      node.removeEventListener("lostpointercapture", onUp);
      motion.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onHidden);
      curtain?.destroy();
      control.current = null;
    };
  }, [locked, photo, instance, startOpen]);

  const goToWorks = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    control.current?.open(false);
    const library = document.getElementById(libraryId);
    library?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    library?.focus({ preventScroll: true });
  };

  return (
    <section ref={stage} className={`ast${locked ? " ast--still" : ""}`}>
      <div className="ast-scenery" aria-hidden="true">
        {photo && (
          <div className="ast-portrait">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt=""
              fetchPriority="high"
              decoding="async"
              style={{ objectPosition: focus ?? "50% 40%" }}
            />
          </div>
        )}
        <div className="ast-vignette" />
      </div>
      <div className="ast-velvet" aria-hidden="true">
        <div className="ast-fabric" />
      </div>
      {!locked && (
        <canvas ref={canvas} className="ast-cloth" aria-hidden="true" />
      )}

      {locked ? (
        <span className="ast-ribbon ast-ribbon--still" aria-hidden="true">
          <canvas className="ast-ribbon__strip" aria-hidden="true" />
        </span>
      ) : (
        <button
          ref={ribbon}
          type="button"
          className="ast-ribbon"
          aria-label={curtainLabel}
          title={ribbonHint}
          aria-pressed="true"
        >
          <canvas className="ast-ribbon__strip" aria-hidden="true" />
        </button>
      )}
      <a className="ap-skip" href={`#${libraryId}`} onClick={goToWorks}>
        {toWorks}
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3v17m-6-6 6 6 6-6" />
        </svg>
      </a>
    </section>
  );
}

/** The curtain's geometry as CSS variables: the fallback cloth, the ribbon and the name follow it. */
function paint(
  node: HTMLElement,
  opening: number,
  width: number,
  height: number,
  rig?: Drape,
) {
  const shape = authorShape(opening, width, height);
  const { edge, upperFlare } = shape;

  node.style.setProperty("--reveal", opening.toFixed(4));

  const boundary = (t: number) =>
    rig ? rig.edge(t) : curtainEdgeAt(opening, width, height, t, shape);
  // Once the renderer owns the cloth, updating the hidden CSS mask and
  // all its inherited properties on every pointer sample just wastes a frame.
  if (!node.querySelector(".ast-cloth[data-rendered]") || !rig) {
    const samples = rig
      ? Array.from({ length: H + 1 }, (_, i) => i / H)
      : edgeSamples;
    const points = samples.map(
      (y) => `${boundary(y).toFixed(1)}px ${y * 100}%`,
    );
    const bounds = velvetBounds(width, height);
    const hidden = beyondWing(width, height, opening);
    const plateWidth =
      (Math.max(shape.lowerFlare, upperFlare) + edge + hidden) / bounds.span;
    node.style.setProperty(
      "--nap-size",
      plateWidth + "px " + height / bounds.drop + "px",
    );
    node.style.setProperty(
      "--nap-origin",
      -hidden -
        bounds.left * plateWidth +
        "px " +
        (-height * bounds.top) / bounds.drop +
        "px",
    );
    node.style.setProperty("--edge", boundary(authorTie(width, height, opening)) + "px");
    node.style.setProperty("--top-flare", `${upperFlare}px`);
    node.style.setProperty("--stage-width", `${width}px`);
    node.style.setProperty(
      "--fabric-clip",
      `polygon(0 0,${points.join(",")},0 100%)`,
    );
  }
  const tie = authorTie(width, height, opening);
  const pin = rig?.panels[0].binding();
  paintRibbon(
    node,
    width,
    ribbonPose(
      width,
      height,
      opening,
      pin?.x ?? boundary(tie),
      pin?.y ?? tie * height,
    ),
  );
  node.dataset.opening = opening.toFixed(3);
}
