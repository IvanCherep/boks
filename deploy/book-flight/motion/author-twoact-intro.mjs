                                                                            

const PHYSICAL_RADIUS = 29;
const BODY_LENGTH = 1650;
const CAMERA_DISTANCE = 700;
const DOCK_X = 194;
const DOCK_Y = 99;
const WITHDRAW_IN = 6.45;
const WITHDRAW_OUT = 6.95;
const clamp = (value        ) => Math.max(0, Math.min(1, value));
const ease = (value        ) => {
  const u = clamp(value);
  return u * u * u * (10 + u * (-15 + 6 * u));
};
const progress = (time        , start        , end        ) => ease((time - start) / (end - start));

                                                    
                     
                
                   
  

/** Two straight appearances separated by a turn that stays entirely offscreen. */
export function strictIntroAt(time        , titleWidth = 540, titleSize = 63)                   {
  const firstPass = time < 2.1;
  const withdrawal = progress(time, WITHDRAW_IN, WITHDRAW_OUT);
  const firstX = 1300 - 3500 * progress(time, .20, 1.85);
  const dockX = DOCK_X - (DOCK_X + 140) * withdrawal;
  const entryX = -140 + (DOCK_X + 140) * progress(time, 2.10, 2.95);
  const headX = firstPass ? firstX : time < 2.95 ? entryX : dockX;
  const y = firstPass ? 452 + titleSize * .51 : DOCK_Y;
  const z = firstPass ? -120 : 0;
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE + z);
  const direction = firstPass ? -1 : 1;
  const head = firstPass ? (1300 - headX) / scale : headX;
  const tail = head - BODY_LENGTH;
  const count = Math.ceil(BODY_LENGTH / .65);
  const points                      = Array.from({ length: count + 1 }, (_, index) => {
    const distance = tail + BODY_LENGTH * index / count;
    return {
      x: headX - direction * (head - distance) * scale,
      y, z, scale, radius: PHYSICAL_RADIUS * scale, distance,
    };
  });
  const tip = points[points.length - 1];
  const inDockAppearance = time >= 2.10 && time < WITHDRAW_OUT;
  // The 1,650-unit tail clears left before either visibility window closes.
  // The gap therefore never conceals a visible turnaround or a shortened body.
  const visible = (time >= .20 && time < 1.90) || inDockAppearance;
  const reveal = progress(time, 2.25, 2.95);
  const titleOpacity = reveal;
  // Cover the complete measured name before opening the remaining empty card.
  const revealX = reveal >= 1 ? 1200 : reveal * Math.min(1200, 61 + titleWidth + 36);
  const dotOpacity = progress(time, 2.95, 3.05);
  const pulse = time < 3.96 ? progress(time, 3.74, 3.96) : 1 - progress(time, 3.96, 4.20);
  // Both circular red discs share one size-and-brightness pulse. All yellow
  // sections retain one physical radius throughout the entrance, pulse and exit.
  const logo                           = inDockAppearance
    ? [headX - BODY_LENGTH, headX, -999] : [999, -999, -999];
  return {
    points, tip, head, tail, visible, logo,
    nearDistance: Infinity, radius: PHYSICAL_RADIUS, physicalRadius: PHYSICAL_RADIUS,
    titleOpacity, revealX, dotOpacity, pulse, dotScale: 1 + .35 * pulse,
    phase: firstPass ? (time < .20 ? 'gap' : time < 1.90 ? 'sweep' : 'gap')
      : time < 2.95 ? 'return' : time < 4.20 ? 'dock' : time < WITHDRAW_IN ? 'hold'
        : time < WITHDRAW_OUT ? 'depart' : 'gap',
  };
}
