"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { designPictures, neighbourDesign, type CardDesign } from "@/lib/boks/author-card/designs";
import { createCardTilt } from "./card-tilt";
import { exposure, makeReflection } from "./card-reflection";
import { CardPrint, type CardPerson } from "./print";

/**
 * The open визитка: it leans towards the pointer, and the light plays on the
 * brushstrokes. With `onSwipe` (the try-on) a sideways swipe turns to the next
 * design. The thumbnail shows first, the full artwork after it has decoded,
 * and a late picture never replaces a design already turned past.
 */

type Shown = { design: CardDesign; small: boolean };

/** Decoded pictures, the last few only: three thumbnails, two full artworks. */
function createLoader() {
  const caches = { small: new Map<string, Promise<HTMLImageElement[] | null>>(), full: new Map<string, Promise<HTMLImageElement[] | null>>() };
  return (design: CardDesign, small: boolean, priority: "high" | "low") => {
    const cache = small ? caches.small : caches.full;
    let decoded = cache.get(design.id);
    if (decoded) cache.delete(design.id);
    else {
      const loading: Promise<HTMLImageElement[] | null> = Promise.all(designPictures(design, small).map(async (address) => {
        const image = new Image();
        image.fetchPriority = priority;
        image.src = address;
        await image.decode();
        return image;
      })).catch(() => {
        if (cache.get(design.id) === loading) cache.delete(design.id);
        return null;
      });
      decoded = loading;
    }
    cache.set(design.id, decoded);
    if (cache.size > (small ? 3 : 2)) cache.delete(cache.keys().next().value!);
    return decoded;
  };
}

const savesData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

export function CardStage({ person, design, label, onSwipe, onReady }: {
  person: CardPerson; design: CardDesign; label?: string;
  onSwipe?: (step: 1 | -1) => void;
  /** Told when `design` is the one on screen (false while its picture is on the way). */
  onReady?: (ready: boolean) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const glint = useRef<HTMLSpanElement>(null);
  const seal = useRef<SVGPathElement>(null);
  const loader = useRef<ReturnType<typeof createLoader> | null>(null);
  const tilt = useRef(createCardTilt());
  const [shown, setShown] = useState<Shown>({ design, small: true });
  const [artwork, setArtwork] = useState<{ id: string; image: HTMLImageElement } | null>(null);
  const swipe = useRef(onSwipe);
  const ready = useRef(onReady);
  useLayoutEffect(() => { swipe.current = onSwipe; ready.current = onReady; });
  const trying = Boolean(onSwipe);

  const reflect = useCallback(() => {
    const [left, right] = exposure(tilt.current.x, tilt.current.y);
    if (seal.current) seal.current.style.opacity = String(0.14 * left + 0.04 * right);
    const layers = glint.current?.children;
    if (layers?.length === 2) {
      (layers[0] as HTMLElement).style.opacity = String(left);
      (layers[1] as HTMLElement).style.opacity = String(right);
    }
  }, []);

  // The design's pictures: the thumbnail at once, the artwork after a pause, the neighbours' thumbnails while trying on.
  useEffect(() => {
    let live = true;
    const load = (loader.current ??= createLoader());
    let timer = 0;
    ready.current?.(false);
    void (async () => {
      const preview = (await load(design, true, "high")) ?? (await load(design, false, "high"));
      if (!live) return;
      setShown((now) => (now.design === design ? now : { design, small: true }));
      if (preview) setArtwork({ id: design.id, image: preview[0] });
      ready.current?.(true);
      timer = window.setTimeout(async () => {
        if (savesData()) return;
        const full = load(design, false, "high");
        if (trying) for (const step of [1, -1]) void load(neighbourDesign(design, step), true, "low");
        const loaded = await full;
        if (!live || !loaded) return;
        setShown({ design, small: false });
        setArtwork({ id: design.id, image: loaded[0] });
      }, trying ? 160 : 0);
    })();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [design, trying]);

  // The two pictures of light, made when the browser has a moment.
  useEffect(() => {
    const target = glint.current;
    if (!target) return;
    target.replaceChildren();
    if (!artwork || artwork.id !== shown.design.id || artwork.id === "classic") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const prepare = () => {
      target.replaceChildren(...makeReflection(artwork.id, artwork.image));
      reflect();
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(prepare, { timeout: 250 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(prepare, 0);
    return () => window.clearTimeout(id);
  }, [artwork, shown.design, reflect]);

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let touch: { id: number; x: number; y: number } | null = null;
    const light = (now: number) => {
      // A pause in a background tab is never one visible step.
      const seconds = Math.max(0, Math.min((now - last) / 1000, 1 / 24));
      last = now;
      const moving = tilt.current.step(seconds);
      const { x, y, lift } = tilt.current;
      node.style.setProperty("--pose", `rotateX(${-y * 3.5}deg) rotateY(${x * 5}deg) translateZ(${lift * 5}px)`);
      reflect();
      frame = moving ? requestAnimationFrame(light) : 0;
    };
    const request = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(light);
    };
    const settle = () => {
      if (reduced.matches || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        tilt.current = createCardTilt();
        node.style.removeProperty("--pose");
        reflect();
        return;
      }
      tilt.current.release();
      if (tilt.current.lift) request();
    };
    const aim = (event: PointerEvent) => {
      if (reduced.matches) return;
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const across = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1));
      tilt.current.aim(across((event.clientX - box.left) / box.width), across((event.clientY - box.top) / box.height));
      request();
    };
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
      node.setPointerCapture(event.pointerId);
      if (event.pointerType !== "mouse") aim(event);
    };
    const move = (event: PointerEvent) => {
      if (event.isPrimary && event.pointerType === "mouse") aim(event);
    };
    const release = (event: PointerEvent) => {
      if (!touch || event.pointerId !== touch.id) return;
      const from = touch;
      touch = null;
      if (event.pointerType !== "mouse" || event.type !== "pointerup") settle();
      if (event.type !== "pointerup") return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (swipe.current && Math.abs(dx) > Math.max(35, Math.abs(dy) * 1.5)) swipe.current(dx < 0 ? 1 : -1);
    };
    const leave = () => { if (!touch) settle(); };
    const abort = () => { touch = null; settle(); };
    const hidden = () => { if (document.hidden) abort(); };
    // The print is laid out in its own width; only its resolution follows the screen.
    const sizes = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (width) node.style.setProperty("--print-scale", String(Math.min(2, Math.max(1, 2400 / (width * window.devicePixelRatio)))));
    });
    sizes.observe(node);
    node.addEventListener("pointerdown", down);
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) node.addEventListener(name, release);
    reduced.addEventListener("change", settle);
    window.addEventListener("blur", abort);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) node.removeEventListener(name, release);
      reduced.removeEventListener("change", settle);
      window.removeEventListener("blur", abort);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [reflect]);

  return (
    <div className="bxp-stage" ref={stage} role={label ? "group" : undefined} aria-label={label} aria-busy={shown.design !== design || undefined}>
      <CardPrint person={person} design={shown.design} small={shown.small} heading glintRef={glint} sealRef={seal} />
    </div>
  );
}
