                                                    
                                                                     
                                                    
                                                                                                                     

export const AUTHOR_REVEAL_DURATION = 11.4;
const PHYSICAL_RADIUS = 29;
const BODY_LENGTH = 1650;
const CAMERA_DISTANCE = 700;
const VANISHING_POINT = [760, 330]         ;
const RETURN_IN = 6.65;
const RETURN_END = 7.55;
const SWEEP_OUT = 3.15;
const DOCK             = [194, 99, 0];
const clamp = (v        , lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const ease = (value        ) => { const q = clamp(value); return q * q * (3 - 2 * q); };

function motion(keys                , time        ) {
  const i = keys.findIndex(([at]) => at > time);
  if (i === 0) return keys[0][1];
  if (i < 0) return keys[keys.length - 1][1];
  const [a, x, vx = 0] = keys[i - 1];
  const [b, y, vy = 0] = keys[i];
  const span = b - a;
  const t = (time - a) / span;
  return x + (y - x) * ease(t) + span * t * (1 - t) * (vx * (1 - t) - vy * t);
}

function movingKeys(knots                                        )                 {
  const slopes = knots.slice(1).map(([time, distance], i) =>
    (distance - knots[i][1]) / (time - knots[i][0]));
  return knots.map(([time, distance], i)      => {
    const speed = i === 0 ? slopes[0] : i === knots.length - 1 ? slopes[slopes.length - 1]
      : 2 * slopes[i - 1] * slopes[i] / (slopes[i - 1] + slopes[i]);
    return [time, distance, speed];
  });
}

/** Author in screen space, but interpolate and measure the actual 3D route. */
function world(x        , y        , z        )             {
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE + z);
  return [VANISHING_POINT[0] + (x - VANISHING_POINT[0]) / scale,
    VANISHING_POINT[1] + (y - VANISHING_POINT[1]) / scale, z];
}

function projected(point            , distance        )                    {
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE + point[2]);
  return {
    x: VANISHING_POINT[0] + (point[0] - VANISHING_POINT[0]) * scale,
    y: VANISHING_POINT[1] + (point[1] - VANISHING_POINT[1]) * scale,
    z: point[2], scale, radius: PHYSICAL_RADIUS * scale, distance,
  };
}

function hermite(a            , b            , u            , v            , t        )             {
  const t2 = t * t, t3 = t2 * t;
  const h0 = 2 * t3 - 3 * t2 + 1;
  const h1 = t3 - 2 * t2 + t;
  const h2 = -2 * t3 + 3 * t2;
  const h3 = t3 - t2;
  return [0, 1, 2].map(axis => h0 * a[axis] + h1 * u[axis] + h2 * b[axis] + h3 * v[axis])                         ;
}

                                                                                                  
                                                                             

function addPoint(samples        , point            ) {
  const last = samples[samples.length - 1];
  samples.push({ point, distance: last.distance + Math.hypot(point[0] - last.point[0], point[1] - last.point[1], point[2] - last.point[2]) });
}

function makeSweepRoute(titleWidth        , titleSize        )        {
  const nameY = 452 + titleSize * .51;
  const samples         = [{ point: DOCK, distance: 0 }];
  const smoothHeading = (u        ) => u * u * u * (10 + u * (-15 + 6 * u));
  const turnSteps = 720;
  let unitRise = 0;
  for (let i = 0; i < turnSteps; i++) {
    unitRise += Math.sin(Math.PI * smoothHeading((i + .5) / turnSteps)) / turnSteps;
  }
  const turn = (fromX        , fromY        , length        ,
    fromAngle        , toAngle        , fromZ        , toZ        ) => {
    let x = fromX, y = fromY;
    for (let i = 1; i <= turnSteps; i++) {
      const angle = fromAngle + (toAngle - fromAngle) * smoothHeading((i - .5) / turnSteps);
      x += length / turnSteps * Math.cos(angle);
      y += length / turnSteps * Math.sin(angle);
      const z = fromZ + (toZ - fromZ) * smoothHeading(i / turnSteps);
      addPoint(samples, world(x, y, z));
    }
    return [x, y]         ;
  };
  const line = (fromX        , fromY        , toX        , toY        , z        ) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / .6));
    for (let i = 1; i <= steps; i++) {
      const q = i / steps;
      addPoint(samples, world(fromX + (toX - fromX) * q, fromY + (toY - fromY) * q, z));
    }
  };
  // Ease curvature itself into and out of the visible bend. Its minimum screen
  // radius is 430 / (1.875 * PI) = 73 px, well above the 29 px tube radius.
  // Heading has zero first/second derivatives at each end, so the arc joins
  // both straight sections without the previous C1-only elbow.
  const first = turn(DOCK[0], DOCK[1], 430, 0, Math.PI, 0, 0);
  line(first[0], first[1], -220, first[1], 0);
  // Reorient and change depth entirely outside the left edge. The returned
  // horizontal tangent then continues directly into the straight name pass.
  const secondLength = (nameY - first[1]) / unitRise;
  const second = turn(-220, first[1], secondLength, Math.PI, 0, 0, -120);
  line(second[0], second[1], -42, nameY, -120);
  const entry = samples[samples.length - 1].distance;
  // Pass the whole surname before curving down. The 55 px clearance keeps
  // the 35 px trailing cap beyond the last glyph when the reveal completes.
  const exitX = 61 + titleWidth + 55;
  line(-42, nameY, exitX, nameY, -120);
  const revealEnd = samples[samples.length - 1].distance;
  // This quarter-turn also eases curvature to zero at both straight joins.
  // At 300 px of arc its minimum projected radius is 102 px, so the inside
  // contour remains broad rather than folding into an angular elbow.
  const down = turn(exitX, nameY, 300, 0, Math.PI / 2, -120, -120);
  const downStart = samples[samples.length - 1].distance;
  // Keep the long body moving: the final tail is well below the frame before
  // hiding the route. Nothing disappears while it still overlaps the card.
  line(down[0], down[1], down[0], 3020, -120);
  const end = samples[samples.length - 1].distance;
  const sweepKeys = movingKeys([
    [1.25, entry], [2.35, entry + BODY_LENGTH],
    [2.95, downStart + BODY_LENGTH], [SWEEP_OUT, end],
  ]);
  return {
    samples, end, entry, revealEnd, rearStart: Infinity, prePoint: DOCK, preDirection: [1, 0, 0],
    headKeys: [[0, 0], [.45, 0], ...sweepKeys]                  ,
  };
}

function monotoneTangents(points                       , axis        ) {
  const delta = points.slice(1).map((p, i) => p[axis] - points[i][axis]);
  return points.map((_, i) => {
    if (i === 0) return axis === 2 ? 0 : delta[0];
    if (i === points.length - 1) return delta[delta.length - 1];
    const a = delta[i - 1], b = delta[i];
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
}

function makeDepthRoute()        {
  // The turn/reorientation has happened outside the frame. Projected x keeps
  // increasing and y keeps decreasing, including behind the left shoulder.
  const authored                        = [
    [-100, 620, -250], [180, 609, -180], [300, 565, 450], [420, 500, 700],
    [620, 430, 1500], [740, 410, 2400], [780, 400, 6500],
  ];
  const axes = [0, 1, 2].map(axis => monotoneTangents(authored, axis));
  const tangents               = authored.map((_, i) => [axes[0][i], axes[1][i], axes[2][i]]);
  const first = world(...authored[0]);
  const samples         = [{ point: first, distance: 0 }];
  const waypointDistances = [0];
  for (let segment = 0; segment < authored.length - 1; segment++) {
    for (let i = 1; i <= 240; i++) {
      const screen = hermite(authored[segment], authored[segment + 1], tangents[segment], tangents[segment + 1], i / 240);
      addPoint(samples, world(...screen));
    }
    waypointDistances.push(samples[samples.length - 1].distance);
  }
  const end = samples[samples.length - 1].distance;
  const length = Math.hypot(280, -11);
  return {
    samples, end, entry: 0, rearStart: waypointDistances[4], prePoint: first,
    preDirection: [280 / length, -11 / length, 0],
    headKeys: movingKeys([
      [3.95, 0], [4.35, waypointDistances[1]], [4.60, waypointDistances[2]],
      [4.85, waypointDistances[3]], [5.15, waypointDistances[4]],
      [5.55, waypointDistances[5]], [6.30, end],
    ]),
  };
}

const sweepRoutes = new Map               ();
const depthRoute = makeDepthRoute();

function sample(route       , distance        )             {
  if (distance < 0) return [route.prePoint[0] + distance * route.preDirection[0],
    route.prePoint[1] + distance * route.preDirection[1], route.prePoint[2] + distance * route.preDirection[2]];
  const d = clamp(distance, 0, route.end);
  let lo = 0, hi = route.samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (route.samples[mid].distance < d) lo = mid;
    else hi = mid;
  }
  const a = route.samples[lo], b = route.samples[hi];
  const q = (d - a.distance) / (b.distance - a.distance);
  return [a.point[0] + (b.point[0] - a.point[0]) * q,
    a.point[1] + (b.point[1] - a.point[1]) * q,
    a.point[2] + (b.point[2] - a.point[2]) * q];
}

export function authorRevealAt(time        , titleWidth = 540, titleSize = 63, loopReset = false) {
  const sweepKey = `${titleWidth}:${titleSize}`;
  let sweepRoute = sweepRoutes.get(sweepKey);
  if (!sweepRoute) { sweepRoute = makeSweepRoute(titleWidth, titleSize); sweepRoutes.set(sweepKey, sweepRoute); }
  const inDepth = time >= 3.95 && time < RETURN_IN;
  const route = inDepth ? depthRoute : sweepRoute;
  const returned = time >= RETURN_IN;
  const dockX = motion([[RETURN_IN, -160], [RETURN_END, DOCK[0]]], time);
  const head = returned ? 0 : motion(route.headKeys, time);
  const tail = head - BODY_LENGTH;
  const count = Math.ceil(BODY_LENGTH / .65);
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const distance = tail + (head - tail) * index / count;
    if (returned) return projected([dockX + distance, DOCK[1], 0], distance);
    return projected(sample(route , distance), distance);
  });
  const tip = points[points.length - 1];
  const visible = time < SWEEP_OUT || (time >= 3.95 && time < 6.48) || returned;
  const titleOpacity = loopReset ? 1 - ease((time - 10.15) / .60) : 1;
  const trailing = points[0];
  // The stationary name is revealed in the clear wake of the trailing end,
  // never underneath the yellow body currently crossing its glyphs.
  const revealX = time >= SWEEP_OUT || tail >= sweepRoute.revealEnd  ? 1200 : tail < sweepRoute.entry ? 0
    : clamp(trailing.x - trailing.radius - 5, 0, 1200);
  const nearDistance = returned ? Infinity : route.rearStart;
  let logo                           = [999, -999, -999];
  if (returned) logo = [dockX - BODY_LENGTH, dockX, dockX];
  else if (!inDepth && tail <= 0) logo = [DOCK[0] + tail, DOCK[0], -999];
  return {
    points, tip, head, tail, nearDistance, visible, logo, radius: PHYSICAL_RADIUS,
    revealX, titleOpacity,
    phase: returned ? (time < RETURN_END ? 'return' : 'hold')
      : time < .45 ? 'dock' : time < 1.25 ? 'depart' : time < SWEEP_OUT ? 'sweep'
        : time < 3.95 ? 'gap' : 'depth',
    // World radius is fixed. Only perspective changes apparent width, point by point.
    physicalRadius: PHYSICAL_RADIUS,
  };
}

                                                                  
                                                                                                            

function sectionsFor(points                              )            {
  return points.map((point, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(angle) * point.radius, ny = Math.cos(angle) * point.radius;
    return { point, left: [point.x - nx, point.y - ny], right: [point.x + nx, point.y + ny], angle };
  });
}

function paintTube(ctx                          , sections                    ) {
  // Each little segment is an opaque round stroke. Unlike a compound union
  // mask, it cannot accumulate winding/clip antialias rings inside a tight U.
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i], b = sections[i + 1];
    const light = 1 - .08 * clamp((a.point.z + b.point.z) / 4000);
    const left                   = [(a.left[0] + b.left[0]) / 2, (a.left[1] + b.left[1]) / 2];
    const right                   = [(a.right[0] + b.right[0]) / 2, (a.right[1] + b.right[1]) / 2];
    const gradient = ctx.createLinearGradient(...left, ...right);
    gradient.addColorStop(0, `rgb(${Math.round(255 * light)},${Math.round(225 * light)},47)`);
    gradient.addColorStop(.4, `rgb(${Math.round(255 * light)},${Math.round(229 * light)},53)`);
    gradient.addColorStop(1, `rgb(${Math.round(255 * light)},${Math.round(219 * light)},35)`);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = a.point.radius + b.point.radius;
    ctx.beginPath(); ctx.moveTo(a.point.x, a.point.y); ctx.lineTo(b.point.x, b.point.y);
    ctx.stroke();
  }
  ctx.restore();
}

function paintDisc(ctx                          , point                   ) {
  const r = point.radius * .728;
  const red = ctx.createRadialGradient(point.x - r * .32, point.y - r * .32, 0, point.x, point.y, r);
  red.addColorStop(0, '#ee4d33'); red.addColorStop(.74, '#d43125'); red.addColorStop(1, '#b8231e');
  ctx.fillStyle = red; ctx.beginPath(); ctx.arc(point.x, point.y, r, 0, Math.PI * 2); ctx.fill();
}

/** The red end-cap marking is composited after the travelling body. */
export function drawAuthorHead(ctx                          , point                   ) {
  paintDisc(ctx, point);
}

/** Split a travelling tube at the stationary type plane using its actual z.
 * Normals come from the complete path, so both layers meet without a kink. */
export function drawAuthorDepthPlane(ctx                          , frame                   ,
  layer                  , width        , height        , drawHead = true) {
  ctx.clearRect(0, 0, width, height);
  if (!frame.visible || frame.points.length < 2) return;
  const sections = sectionsFor(frame.points);
  const front = layer === 'front';
  let run            = [];
  const flush = () => { if (run.length >= 2) paintTube(ctx, run); run = []; };
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i], b = sections[i + 1];
    const onLayer = ((a.point.z + b.point.z) / 2 < 0) === front;
    if (onLayer) { if (!run.length) run.push(a); run.push(b); }
    else flush();
  }
  flush();
  if (drawHead && (frame.tip.z < 0) === front) paintDisc(ctx, frame.tip);
}

/** Place a pixel-identical portrait cutout between back and front surfaces. */
export function drawAuthorReveal(ctx                          , frame                   ,
  layer                  , width        , height        , drawHead = true) {
  ctx.clearRect(0, 0, width, height);
  if (!frame.visible || frame.points.length < 2) return;
  const sections = sectionsFor(frame.points);
  if (layer === 'back') {
    paintTube(ctx, sections); if (drawHead) paintDisc(ctx, frame.tip); return;
  }
  // Reuse full-body normals so front and back use exactly the same strokes.
  const nearSections = sections.filter(section => section.point.distance <= frame.nearDistance);
  if (nearSections.length >= 2) paintTube(ctx, nearSections);
  if (drawHead && frame.head <= frame.nearDistance) paintDisc(ctx, frame.tip);
}
