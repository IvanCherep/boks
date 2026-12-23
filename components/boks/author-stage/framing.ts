import type { CSSProperties } from "react";

/**
 * How a portrait sits on the author stage: where the face is in the picture
 * and how large the picture is shown, from the designers' kit (v157). It
 * belongs to one picture, not to the author: a new photo has a new address and
 * takes the standard frame, which suits a square portrait with the face a
 * little above the middle.
 */
type Framing = {
  /** The point of the picture put on the stage's axis, in per cent. */
  face?: [x: number, y: number];
  scale?: number;
  /** On an upright stage, when it differs. */
  tallScale?: number;
  /** The picture's own side in pixels, when it is not 1080: it is never enlarged past it. */
  side?: number;
};

const framings: Record<string, Framing> = {
  "aksenova@1": { face: [48.5, 41], scale: 0.96, tallScale: 0.92 },
  "avgust@1": { face: [51, 37], scale: 0.95, tallScale: 0.91 },
  "demidov@1": { face: [49, 39], scale: 1.1, tallScale: 1.02 },
  "gofman@1": { face: [46, 42], scale: 1.06 },
  "khabaznya@2": { face: [50, 34], scale: 1.07 },
  "komarov-stage": { face: [55, 36], scale: 0.91, side: 1254 },
  "kubrin@1": { face: [43, 39], scale: 1.09 },
  "kudakova@1": { face: [54, 38], scale: 1.14, tallScale: 1 },
  "malygina@1": { face: [53, 49], scale: 0.98 },
  "malyo-subbotina-stage": { face: [47, 36], scale: 1.04, side: 1254 },
  "prokhorov-stage": { face: [51, 36], scale: 0.98, side: 909 },
  "sorokin@3": { face: [50, 41.5] },
  "vodennikov@2": { face: [51, 37], scale: 0.96 },
};

/** `aksenova@1` for an author's own photo, `komarov-stage` for a portrait made for the stage. */
export function portraitKey(photo: string | null | undefined): string | null {
  const own = /^\/a\/([^/]+)\/photo\?v=(\d+)/.exec(photo ?? "");
  if (own) return `${decodeURIComponent(own[1])}@${own[2]}`;
  return /\/([a-z0-9-]+-stage)\.(?:jpg|webp)$/.exec(photo ?? "")?.[1] ?? null;
}

export function portraitFraming(photo: string | null | undefined): CSSProperties {
  const key = portraitKey(photo);
  const framing = key && Object.hasOwn(framings, key) ? framings[key] : null;
  if (!framing) return {};
  const style: Record<string, string | number> = {};
  if (framing.face) {
    style["--face-x"] = `${framing.face[0]}%`;
    style["--face-y"] = `${framing.face[1]}%`;
  }
  if (framing.scale) style["--photo-scale"] = framing.scale;
  if (framing.tallScale) style["--photo-scale-tall"] = framing.tallScale;
  if (framing.side) style["--photo-side"] = `${framing.side}px`;
  return style as CSSProperties;
}
