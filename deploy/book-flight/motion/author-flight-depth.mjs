                                                         

                                                    
                                                    
                                                                    

export const FLIGHT_START = 5.30;
export const ARRIVAL = 9.90;
export const WITHDRAW_FIT = 11.00;
export const END = 11.40;
export const HIDE = 11.55;
const PHYSICAL_RADIUS = 29;
const INITIAL_BODY_LENGTH = 2600;
const FINAL_BODY_LENGTH = 1900;
const FREE_FLIGHT_SCALE = 4.60 / 5.35;
const flightTime = (oldTime        ) => FLIGHT_START + (oldTime - FLIGHT_START) * FREE_FLIGHT_SCALE;
const smoothStep = (value        ) => {
  const q = Math.max(0, Math.min(1, value));
  return q ** 3 * (10 + q * (-15 + 6 * q));
};
const CAMERA_DISTANCE = 700;

function movingKeys(knots                                        )        {
  const slopes = knots.slice(1).map(([time, distance], i) =>
    (distance - knots[i][1]) / (time - knots[i][0]));
  return knots.map(([time, distance], i)      => [time, distance,
    i === 0 ? slopes[0] : i === knots.length - 1 ? slopes[slopes.length - 1]
      : 2 * slopes[i - 1] * slopes[i] / (slopes[i - 1] + slopes[i])]);
}

/** Monotone quintic distance clock with shared velocity and acceleration. */
function motion(keys                , time        ) {
  const i = keys.findIndex(([at]) => at > time);
  if (i === 0) return keys[0][1];
  if (i < 0) return keys[keys.length - 1][1];
  const [a, x, vx] = keys[i - 1], [b, y, vy] = keys[i];
  const span = b - a, q = (time - a) / span;
  const displacement = y - x - span * vx, velocityChange = span * (vy - vx);
  const c3 = 10 * displacement - 4 * velocityChange;
  const c4 = -15 * displacement + 7 * velocityChange;
  const c5 = 6 * displacement - 3 * velocityChange;
  return x + span * vx * q + q ** 3 * (c3 + q * (c4 + q * c5));
}

/** Clamped uniform cubic B-spline; simple interior knots give C2 curvature. */
function spline(controls                       , q        )             {
  const count = controls.length, end = count - 3;
  if (q >= end) return controls[count - 1];
  const knots = (i        ) => i <= 3 ? 0 : i >= count ? end : i - 3;
  const span = Math.floor(Math.max(0, q)) + 3;
  const d = Array.from({ length: 4 }, (_, j) => [...controls[span - 3 + j]]);
  for (let r = 1; r <= 3; r++) for (let j = 3; j >= r; j--) {
    const i = span - 3 + j;
    const alpha = (q - knots(i)) / (knots(i + 4 - r) - knots(i));
    for (let axis = 0; axis < 3; axis++) d[j][axis] = (1 - alpha) * d[j - 1][axis] + alpha * d[j][axis];
  }
  return d[3]                         ;
}

function makeRoute(titleWidth        , titleSize        ) {
  const dotX = 61 + titleWidth + 16, dotY = 452 + .75 * titleSize;
  const world = (x        , y        , z        )             => {
    const inverseScale = (CAMERA_DISTANCE + z) / CAMERA_DISTANCE;
    return [dotX + (x - dotX) * inverseScale, dotY + (y - dotY) * inverseScale, z];
  };
  // The first and final three controls lie on the punctuation's camera ray.
  // The head emerges from the same point as its long, already-present body;
  // there is no short capsule, detached head, width morph or camera motion.
  const authored                        = [
    [dotX, dotY, 1400], [dotX, dotY, 1350], [dotX, dotY, 1250],
    [810, 650, 500], [780, 850, -420], [350, 700, -420],
    [70, 550, -420], [10, 300, -220], [200, 150, -20],
    [470, 170, 150], [650, 300, 350], [610, 410, 500],
    [370, 410, 500], [140, 480, 250], [30, 850, -100],
    [340, 650, 450], [500, 540, 850], [dotX - 40, dotY + 12, 1200],
    [dotX, dotY, 1250], [dotX, dotY, 1350], [dotX, dotY, 1400],
  ];
  const controls = authored.map(point => world(...point));
  const endQ = controls.length - 3;
  const landmarks = [0, 3.2, 5, 7.5, 10.2, 12.8, 15, endQ];
  const parameters = [...Array.from({ length: 6000 }, (_, i) => endQ * (i + 1) / 6000), ...landmarks.slice(1)]
    .sort((a, b) => a - b).filter((q, i, all) => i === 0 || q > all[i - 1]);
  const samples         = [{ point: controls[0], distance: 0 }];
  const distances = [0];
  const append = (point            ) => {
    const last = samples[samples.length - 1];
    const distance = last.distance + Math.hypot(point[0] - last.point[0],
      point[1] - last.point[1], point[2] - last.point[2]);
    samples.push({ point, distance });
    return distance;
  };
  for (const q of parameters) {
    const distance = append(spline(controls, q));
    const landmark = landmarks.indexOf(q);
    if (landmark >= 0) distances[landmark] = distance;
  }
  // A straight continuation swallows the complete body into the same imprint.
  for (let i = 1; i <= 600; i++) append([dotX, dotY, 1400 + 5100 * i / 600]);
  const end = samples[samples.length - 1].distance;
  // Find the first sufficiently long interval whose entire circular tail cap
  // is safely below the frame. Trimming only inside that interval leaves all
  // visible pixels unchanged while clearing the old loop before the return.
  let hiddenStart                    , hiddenEnd                    ;
  const reduction = INITIAL_BODY_LENGTH - FINAL_BODY_LENGTH;
  for (const knot of samples) {
    const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE + knot.point[2]);
    const y = dotY + (knot.point[1] - dotY) * scale;
    const outside = y - PHYSICAL_RADIUS * scale > 632;
    if (outside) {
      if (hiddenStart === undefined) hiddenStart = knot.distance;
      hiddenEnd = knot.distance;
    } else if (hiddenStart !== undefined) {
      if (hiddenEnd  - hiddenStart > reduction + 12) break;
      hiddenStart = hiddenEnd = undefined;
    }
  }
  const canTrim = hiddenStart !== undefined && hiddenEnd !== undefined
    && hiddenEnd - hiddenStart > reduction + 12;
  const finalBodyLength = canTrim ? FINAL_BODY_LENGTH : INITIAL_BODY_LENGTH;
  const tailHiddenStart = canTrim ? hiddenStart  + 2 : Infinity;
  const tailHiddenEnd = canTrim ? hiddenEnd  - 2 : Infinity;
  const trimStartHead = tailHiddenStart + INITIAL_BODY_LENGTH;
  const trimEndHead = tailHiddenEnd + finalBodyLength;
  const incomingTime = flightTime(10.20);
  const headKeys = movingKeys([
    [FLIGHT_START, 0], [flightTime(6.55), distances[1]], [flightTime(7.35), distances[2]],
    [flightTime(8.30), distances[3]], [flightTime(9.05), distances[4]], [flightTime(9.70), distances[5]],
    [incomingTime, distances[6]], [ARRIVAL, distances[7]],
  ]);
  // Keep the exact smooth arrival, scaled with the livelier free flight, then
  // accelerate continuously for 0.28 s into a decisive constant-speed pull.
  const concealedDistance = distances[7] + finalBodyLength + 1000;
  const withdrawDistance = concealedDistance - distances[7];
  const arrivalSpeed = 1674.418604651163 / FREE_FLIGHT_SCALE;
  const rampDuration = .28;
  const rampEnd = ARRIVAL + rampDuration;
  const fastSpeed = (withdrawDistance - .5 * rampDuration * arrivalSpeed)
    / (WITHDRAW_FIT - ARRIVAL - .5 * rampDuration);
  const rampDistance = .5 * (arrivalSpeed + fastSpeed) * rampDuration;
  const incomingAverage = (distances[7] - distances[6]) / (ARRIVAL - incomingTime);
  const incomingSpeed = Math.max(0, 2 * incomingAverage - arrivalSpeed);
  headKeys[headKeys.length - 2] = [incomingTime, distances[6], incomingSpeed];
  headKeys[headKeys.length - 1] = [ARRIVAL, distances[7], arrivalSpeed];
  headKeys.push([rampEnd, distances[7] + rampDistance, fastSpeed],
    [WITHDRAW_FIT, concealedDistance, fastSpeed]);
  // At fit the whole shortened body is inside the 7 px imprint. Finish the
  // hidden ray with bounded acceleration/hold/braking, all C2 and no overshoot.
  const hiddenRamp = .10, hiddenBrake = .10;
  const hiddenDuration = END - WITHDRAW_FIT;
  const hiddenSpeed = (end - concealedDistance - .5 * hiddenRamp * fastSpeed)
    / (hiddenDuration - .5 * (hiddenRamp + hiddenBrake));
  const hiddenRampDistance = .5 * (fastSpeed + hiddenSpeed) * hiddenRamp;
  const hiddenBrakeDistance = .5 * hiddenSpeed * hiddenBrake;
  headKeys.push([WITHDRAW_FIT + hiddenRamp, concealedDistance + hiddenRampDistance, hiddenSpeed],
    [END - hiddenBrake, end - hiddenBrakeDistance, hiddenSpeed], [END, end, 0]);
  return { dotX, dotY, samples, end, headKeys, finalBodyLength,
    tailHiddenStart, tailHiddenEnd, trimStartHead, trimEndHead };

}

                                          
const routes = new Map               ();

function sample(route       , distance        )             {
  // Before departure the whole tail is already continuous along the ray,
  // behind its head, rather than being created as a growing short worm.
  if (distance < 0) return [route.dotX, route.dotY, 1400 - distance];
  const d = Math.max(0, Math.min(route.end, distance));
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

export function flightAt(time        , titleWidth = 540, titleSize = 63) {
  const key = `${titleWidth}:${titleSize}`;
  let route = routes.get(key);
  if (!route) { route = makeRoute(titleWidth, titleSize); routes.set(key, route); }
  const head = motion(route.headKeys, time);
  const trimming = Number.isFinite(route.trimStartHead)
    ? smoothStep((head - route.trimStartHead) / (route.trimEndHead - route.trimStartHead)) : 0;
  const bodyLength = INITIAL_BODY_LENGTH - (INITIAL_BODY_LENGTH - route.finalBodyLength) * trimming;
  const tail = head - bodyLength;
  const count = Math.ceil(bodyLength / .65);
  const points                      = Array.from({ length: count + 1 }, (_, i) => {
    const distance = tail + bodyLength * i / count;
    const [x, y, z] = sample(route , distance);
    const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE + z);
    return { x: route .dotX + (x - route .dotX) * scale,
      y: route .dotY + (y - route .dotY) * scale,
      z, scale, radius: PHYSICAL_RADIUS * scale, distance };
  });
  return {
    points, tip: points[points.length - 1], head, tail, nearDistance: Infinity,
    visible: time >= FLIGHT_START && time < HIDE,
    logo: [999, -999, -999]                            , radius: PHYSICAL_RADIUS,
    revealX: 1200, titleOpacity: 1, phase: 'depth'         , physicalRadius: PHYSICAL_RADIUS,
  };
}

                                                                 
