import { drawAuthorReveal, drawAuthorDepthPlane, drawAuthorHead,                                                } from "./author-reveal.mjs";
import { strictIntroAt } from "./author-twoact-intro.mjs";
import { flightAt, ARRIVAL } from "./author-flight-depth.mjs";
import { TITLE_EXIT_START, DOT_EXIT_END, TITLE_EXIT_DURATION_TOTAL, titleDotScaleAt } from "./author-title-exit.mjs";

export const AUTHOR_TWOACT_DURATION = TITLE_EXIT_DURATION_TOTAL;
const HOLD_EXTENSION = 1.8;
const EMERGE = 5.30 + HOLD_EXTENSION;
const ARRIVE = ARRIVAL + HOLD_EXTENSION;
const clamp = (v        ) => Math.max(0, Math.min(1, v));
const smooth = (v        ) => { const q = clamp(v); return q * q * (3 - 2 * q); };

function color(from                   , to                   , q        ) {
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * q)).join(",")})`;
}

                                                     
                     
                   
                   
                
  

/** A formal introduction, a genuine pause, then the punctuation comes alive. */
export function authorTwoActAt(time        , titleWidth = 540, titleSize = 63)                    {
  const intro = strictIntroAt(time, titleWidth, titleSize);
  if (time < EMERGE) return {
    ...intro,
    dotColor: color([238, 77, 51], [255, 138, 74], intro.pulse * .85),
  };
  const flight = flightAt(time - HOLD_EXTENSION, titleWidth, titleSize);
  // The static imprint becomes the moving head. It is restored only when
  // the head returns, so there is never a spare dot during the flight.
  const dotOpacity = time < ARRIVE ? 1 - smooth((time - EMERGE) / .15)
    : smooth((time - ARRIVE) / .18);
  return {
    ...flight,
    titleOpacity: time < TITLE_EXIT_START ? 1 : 0,
    revealX: 1200,
    dotOpacity: time < DOT_EXIT_END ? dotOpacity : 0,
    dotScale: titleDotScaleAt(time),
    dotColor: "#ee4d33",
    pulse: 0,
  };
}

function pulseDisc(ctx                          , point                   , amount        ) {
  const radius = point.radius * .728 * (1 + .25 * amount);
  ctx.save();
  ctx.translate(point.x, point.y);
  const gradient = ctx.createRadialGradient(-radius * .32,
    -radius * .32, 0, 0, 0, radius);
  gradient.addColorStop(0, color([238, 77, 51], [255, 138, 74], amount * .85));
  gradient.addColorStop(.74, color([212, 49, 37], [249, 91, 44], amount * .85));
  gradient.addColorStop(1, color([184, 35, 30], [237, 68, 35], amount * .85));
  ctx.fillStyle = gradient;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawAuthorTwoAct(ctx                          , frame                   ,
  layer                  , width        , height        ) {
  if (frame.phase === 'depth') {
    drawAuthorDepthPlane(ctx, frame, layer, width, height, false);
    if (layer === 'front' && frame.visible) drawAuthorHead(ctx, frame.tip);
    return;
  }
  if (layer === "front") { ctx.clearRect(0, 0, width, height); return; }
  drawAuthorReveal(ctx, frame, "back", width, height, false);
  if (frame.visible) pulseDisc(ctx, frame.tip, frame.pulse);
}
