import { waist, tapeHeight, narrow } from "./tieback";

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
// Leave small landscapes and the narrow portrait composition intact.
export function wideStage(w: number, h: number) {
  return w >= 840 && h >= 500 && (w > h || (w >= 920 && w / h >= 0.86));
}

export function authorTie(w: number, h: number, open = 1) {
  if (wideStage(w, h)) {
    // In pixels a straight line up to its limit, so the CSS places the name by the
    // same rule before any script runs (--under-tie in app/author-page.css).
    const y = Math.min(0.56, (250 + (h - 500) * 0.6692) / h);
    return y + (1 - open) * 0.004;
  }
  const wide = Math.min(0.51, 0.394 + (h - 320) * 0.00049);
  const small = Math.min(0.468, 0.35 + (h - 320) * 0.00052);
  return wide + (small - wide) * narrow(w, h) + (1 - open) * 0.004;
}

// Unloaded silhouette. The binding leads, with the runners initially at
// rest. On a portrait screen most of the gathered fabric parks offstage.
export function authorShape(open: number, w: number, h: number) {
  const a = clamp(open),
    phone = narrow(w, h);
  const lift = a * (1 + 0.23 * (1 - a)),
    slack = a * (1 - a) * 4;
  const desktop = wideStage(w, h);
  const crown = Math.min(desktop ? 0.112 : 0.187, (0.345 * h) / w);
  const tail = Math.min(
    desktop ? 0.069 : 0.041,
    ((desktop ? 0.125 : 0.085) * h) / w,
  );
  return {
    edge: w * 1.01 * (1 - a) + waist(w, h) * a,
    upperFlare:
      w *
      (lift * (crown + (0.065 - crown) * phone) +
        slack * (0.049 - 0.014 * phone)),
    lowerFlare: w * (lift * (tail + (0.018 - tail) * phone) + slack * 0.051),
  };
}
export function curtainEdgeAt(
  a: number,
  w: number,
  h: number,
  y: number,
  shape = authorShape(a, w, h),
) {
  const tie = authorTie(w, h, a);
  const dy = clamp(y) - tie;
  const cuff = (tapeHeight(w, h) * 0.45) / h;
  const span = dy > 0 ? 1 - tie : tie;
  const t = clamp((Math.abs(dy) - cuff) / (span - cuff));
  const upper = t * (1.04 + t * (0.37 - 0.41 * t));
  const skirt = 0.61 * t + 0.39 * (1 - (1 - t) ** 3);
  // A small compressed neck and a soft outward turn immediately above
  // and below the ribbon. Leave the endpoints at the rail and hem fixed.
  const roll = (1 - Math.exp(-t * 11)) * (1 - t) ** 1.58;
  return (
    shape.edge +
    (dy < 0 ? shape.upperFlare * upper : shape.lowerFlare * skirt) +
    a * (1 + 0.85 * (1 - a)) * Math.min(h * 0.041, w * 0.034) * roll
  );
}

// One crop for first paint, the software renderer and WebGL. Coordinates
// are in units of the velvet plate, before deformation by the hanging mesh.
export function velvetBounds(w: number, h: number) {
  const crop = clamp((w / h - 0.58) / 0.62);
  const span = 0.46 + 0.288 * crop * crop * (3 - 2 * crop);
  return { left: 0.835 - span, span, top: 0.058, drop: 0.856 };
}

export function beyondWing(w: number, h: number, open: number) {
  return w * (0.035 + (0.125 + 0.108 * narrow(w, h)) * open);
}
