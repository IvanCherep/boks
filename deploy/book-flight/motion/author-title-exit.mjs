export const DOT_GROW_START = 14.40;
export const DOT_GROW_END = 14.64;
export const TITLE_EXIT_START = 14.52;
export const TITLE_EXIT_END = 15.27;
export const DOT_EXIT_START = 15.30;
export const DOT_EXIT_END = 15.42;
export const TITLE_EXIT_DURATION_TOTAL = 16.00;

const clamp = (value        ) => Math.max(0, Math.min(1, value));
const ease = (value        ) => {
  const u = clamp(value);
  return u * u * u * (10 + u * (-15 + 6 * u));
};
const DOT_RADIUS = 7;
const PORTAL_RADIUS = 20;
const PORTAL_ENTRY = 18;
const INTAKE_DISTANCE = 80;
const TITLE_ORIGIN_X = 61;

/** Every glyph uses this same distance clock; its measured advance is spacing. */
function sharedTravelAt(time        , dotX        ) {
  const elapsed = Math.max(0, Math.min(TITLE_EXIT_END - TITLE_EXIT_START, time - TITLE_EXIT_START));
  const ramp = .10;
  const endDistance = Math.max(0, dotX - PORTAL_ENTRY + INTAKE_DISTANCE - TITLE_ORIGIN_X);
  const speed = endDistance / (TITLE_EXIT_END - TITLE_EXIT_START - ramp * .5);
  if (elapsed < ramp) {
    const u = elapsed / ramp;
    // Integral of quintic smoothstep velocity, matching the following cruise.
    return speed * ramp * (2.5 * u ** 4 - 3 * u ** 5 + u ** 6);
  }
  return speed * (elapsed - ramp * .5);
}

/** Grow into a 40 px portal, hold through absorption, then close by scale alone. */
export function titleDotScaleAt(time        ) {
  const enlarged = PORTAL_RADIUS / DOT_RADIUS;
  if (time < DOT_GROW_END) {
    return 1 + (enlarged - 1) * ease((time - DOT_GROW_START) / (DOT_GROW_END - DOT_GROW_START));
  }
  return enlarged * (1 - ease((time - DOT_EXIT_START) / (DOT_EXIT_END - DOT_EXIT_START)));
}

/** Native text positions with pivot (0, 0); scale always applies uniformly. */
export function titleGlyphExitAt(
  time        , index        , count        , x        , advance        ,
  dotX        , dotY        , titleY = 452, fontSize = 63,
) {
  // Index/count remain in the native-renderer API, but create no individual
  // clocks or delays. All centres advance together in their original order.
  void index; void count;
  const anchorX = Math.max(0, advance) * .5;
  const anchorY = fontSize * .51;
  const fromX = x + anchorX;
  const fromY = titleY + anchorY;
  const travel = sharedTravelAt(time, dotX);
  const transportX = fromX + travel;
  const entryX = dotX - PORTAL_ENTRY;
  const arcStart = dotX - 75;
  const bend = ease((time - TITLE_EXIT_START) / .06);
  const track = clamp((transportX - arcStart) / (entryX - arcStart));
  const inletY = dotY - fontSize * .19;
  const trackY = fromY + bend * (inletY - fromY) * ease(track);
  const intake = clamp((transportX - entryX) / INTAKE_DISTANCE);
  // Continued transport becomes depth. This projection matches the exterior
  // x velocity at entry, and never holds a letter at the circle's entrance.
  const projectedDepth = (1 - intake) ** (INTAKE_DISTANCE / PORTAL_ENTRY);
  const entryY = fromY + (inletY - fromY) * bend;
  const insideX = dotX - PORTAL_ENTRY * projectedDepth;
  const insideY = dotY + (entryY - dotY) * projectedDepth;
  const centreX = transportX < entryX ? transportX : transportX + (insideX - transportX) * bend;
  const centreY = transportX < entryX ? trackY : trackY + (insideY - trackY) * bend;
  const remaining = Math.hypot(dotX - centreX, dotY - centreY);
  // Outside the portal each native advance is retained exactly. Inside, one
  // clear foreground letter is followed by its progressively smaller predecessor.
  // The small entry ease prevents a discontinuity in the uniform scale.
  const maxDimension = Math.max(1, Math.max(0, advance), fontSize);
  const finalScale = Math.min(.02, 1.5 / maxDimension);
  const shrinkDepth = intake * intake * (2 - intake);
  const depthScale = finalScale + (1 - finalScale)
    * (1 - shrinkDepth) ** (INTAKE_DISTANCE / PORTAL_ENTRY);
  const scale = 1 - bend * (1 - depthScale);
  const renderedSize = maxDimension * scale;
  const deeplyInside = intake > 0 && remaining < 1 && renderedSize <= 2;
  const fade = deeplyInside ? ease((2 - renderedSize) / (2 - maxDimension * finalScale)) : 0;
  const progress = clamp(travel / Math.max(.001, entryX + INTAKE_DISTANCE - fromX));
  const opacity = intake >= 1 ? 0 : 1 - fade;
  return {
    x: centreX - anchorX * scale,
    y: centreY - anchorY * scale,
    scale, opacity, visible: progress < 1 && opacity > 0, progress,
  };
}
