/**
 * A living picture, as data and pure maths.
 *
 * A painted frame held for ten seconds is a slide. Here the same frame moves
 * the way its painter meant it: smoke drifts, grass and cloth sway, water
 * runs, a lamp flickers, something large breathes or closes its eye - and a
 * camera travels over the painting to the detail the voice has just named.
 * Nothing is asked of the reader's hand, and no second picture is needed.
 *
 * A scene opts in with `ambience: { effect: "living", ... }`. The renderer is
 * `components/boks/poetry/living-picture.ts`; everything that can be computed
 * without a screen is here, and tested.
 */
import type { ImagePoint } from "@/lib/boks/poetry/gesture";

/** Where the camera is `atMs` into the scene: what it looks at, and how close. 1 is the whole frame. */
export type CameraKey = { atMs: number; x: number; y: number; zoom: number };

/** A soft ellipse of the picture that moves. `angle` turns it, in degrees, clockwise. */
type Region = { at: ImagePoint; radius: ImagePoint; angle?: number };

export type LivingMotion =
  /** To and fro: grass, leaves, cloth, hair. `wave` 0 moves the whole patch as one - a thing afloat. */
  | (Region & { kind: "sway"; by: ImagePoint; periodMs: number; wave?: number })
  /** Always onwards, without a seam: smoke, clouds, a stream. `by` is how far it runs in one `flowMs`. */
  | (Region & { kind: "flow"; by: ImagePoint })
  /** The surface of water: rows sliding against each other. */
  | (Region & { kind: "ripple"; amount: number; periodMs: number })
  /** Swelling and sinking about its middle: a flank, a sleeper's shoulder. */
  | (Region & { kind: "breathe"; amount: number; periodMs: number })
  /** What is painted bright there grows brighter and dimmer; a short period flickers. */
  | (Region & { kind: "glow"; amount: number; periodMs: number })
  /** An eyelid: the paint above the eye drawn down over it. `closed` is keyed by the scene's clock. */
  | (Region & { kind: "eyelid"; keys: { atMs: number; closed: number }[] });

export type LivingAmbience<Over> = {
  effect: "living";
  camera?: CameraKey[];
  motions?: LivingMotion[];
  /** How long one run of every `flow` takes. 7000 ms by default. */
  flowMs?: number;
  /** Drawn over the moving picture, and carried along by its camera. */
  with?: Over[];
};

/** Petals coming down, turning as they fall. */
export type PetalsAmbience = { effect: "petals"; count: number; wind: number; colours: string[] };

/** Dust in a beam, sparks over a chimney: small lights rising through a patch of the picture. */
export type MotesAmbience = {
  effect: "motes";
  count: number;
  at: ImagePoint;
  radius: ImagePoint;
  colour: [number, number, number];
  /** How far one travels in its life, as fractions of the picture. */
  drift: ImagePoint;
  /** 1 by default. */
  size?: number;
};

/** Light catching on water or glass: points that flash and go. */
export type GlintsAmbience = {
  effect: "glints";
  count: number;
  at: ImagePoint;
  radius: ImagePoint;
  colour?: [number, number, number];
};

/** An old print running through the gate: scratches, specks, an unsteady lamp. */
export type FilmAmbience = { effect: "film"; amount: number };

/** The shader's fixed number of moving patches. */
export const maxMotions = 8;

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

function between<K extends { atMs: number }>(keys: readonly K[], ms: number) {
  const after = keys.findIndex((key) => key.atMs > ms);
  if (after === 0) return { from: keys[0], to: keys[0], t: 0 };
  if (after < 0) return { from: keys[keys.length - 1], to: keys[keys.length - 1], t: 0 };
  const from = keys[after - 1];
  const to = keys[after];
  return { from, to, t: ease((ms - from.atMs) / (to.atMs - from.atMs)) };
}

/** Where the camera is, eased from key to key; still before the first and after the last. */
export function cameraAt(keys: readonly CameraKey[] | undefined, ms: number): Omit<CameraKey, "atMs"> | null {
  if (!keys?.length) return null;
  const { from, to, t } = between(keys, ms);
  // Zoom moves by ratio, so a push feels as even near the end as at the start.
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    zoom: from.zoom * Math.pow(to.zoom / from.zoom, t),
  };
}

/** How far an eyelid has come down, 0 open to 1 shut. */
export function lidAt(keys: readonly { atMs: number; closed: number }[], ms: number) {
  if (!keys.length) return 0;
  const { from, to, t } = between(keys, ms);
  return from.closed + (to.closed - from.closed) * t;
}

type Cover = { scaleX: number; scaleY: number; offsetX: number; offsetY: number };

/** The cover crop as the camera sees it. Never past the edge of the painting. */
export function throughCamera(cover: Cover, camera: Omit<CameraKey, "atMs"> | null): Cover {
  if (!camera) return cover;
  const zoom = Math.max(1, camera.zoom);
  const scaleX = cover.scaleX / zoom;
  const scaleY = cover.scaleY / zoom;
  const inside = (value: number, span: number) => Math.max(0, Math.min(1 - span, value - span / 2));
  return { scaleX, scaleY, offsetX: inside(camera.x, scaleX), offsetY: inside(camera.y, scaleY) };
}
