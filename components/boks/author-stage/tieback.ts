// Proportions of the master wordmark and the enamel fitting.
const studInset = 0.405;

// Blend between portrait and wide folds.
export function narrow(w: number, h: number) {
  const z = Math.max(0, Math.min(1, (1.28 - w / h) / 0.55));
  return z * z * (3 - 2 * z);
}
export function tapeHeight(width: number, height: number) {
  const normal = Math.min(
    62,
    Math.max(26, Math.min(height * 0.056, width * 0.034)),
  );
  const small = Math.min(34, Math.max(22, width * 0.066));
  return normal + (small - normal) * narrow(width, height);
}
// Leave one press-stud and its narrow yellow welt on the return of the
// curtain. The extra finger area belongs to the control, never to its art.
export function waist(w: number, h: number) {
  const band = tapeHeight(w, h);
  // At rest show a whole mark or a clasp. Never park halfway through a word.
  if (w <= h && w < 920) return 1.22 * band;
  return Math.max(2.98 * band, 0.139 * w);
}
export function tabEnd(w: number, h: number, a: number, edge: number) {
  const band = tapeHeight(w, h);
  // Drive hit testing and painting from the very same fastening. The press
  // sits inside the velvet. The rolled yellow lip reaches just around it.
  // At the opposite end the fabric continues just past the frame, but
  // the whole stud remains in view. Fade out this margin on take-up.
  const margin = 0.01 * w + 0.095 * band + 9;
  const run = a * (1.01 * w - waist(w, h));
  const slack = Math.max(0, 1 - run / (4 * margin));
  return edge - studInset * band - margin * slack ** 3;
}

// The backing, cap, print, hit area and velvet shadow share a single pose.
// At the wing the strip slides out of view at full scale.
export function ribbonPose(
  w: number,
  height: number,
  open: number,
  edge: number,
  y: number,
) {
  const base = tapeHeight(w, height);
  const home = waist(w, height) - studInset * base;
  const compact = home < 1.9 * base;
  const h = base * (compact ? 1.025 : 1.16);
  const radius = h / 2;
  const adjust = (base - h) / 2;
  const rest = home + adjust;
  const x =
    Math.min(
      w - base / 2 - 9,
      Math.max(base / 2 + 2, tabEnd(w, height, open, edge)),
    ) + adjust;
  const markH = h * 0.602,
    markW = (markH * 860) / 386;
  const stud = 0.4 * h;
  const logo = compact ? -(markW / 2 + 1.02 * h) : -(rest + stud) / 2;
  return {
    x,
    y,
    width: x + radius,
    h,
    radius,
    logo,
    markH,
    markW,
    stud,
    hit: Math.max(44, h),
  };
}
export type Pose = ReturnType<typeof ribbonPose>;
