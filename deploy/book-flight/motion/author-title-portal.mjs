export const TITLE_PORTAL_START = 14.40;
export const TITLE_PORTAL_END = 15.42;

const CLOSE_START = 15.30;
const clamp = (value        ) => Math.max(0, Math.min(1, value));
const ease = (value        ) => {
  const u = clamp(value);
  return u * u * u * (10 + u * (-15 + 6 * u));
};
export function portalAt(time        ) {
  if (time < TITLE_PORTAL_START) return {
    visible: true, phase: 'dot'         , width: 14, height: 14,
    angle: 0, apertureOffset: 0, depth: 0, opening: 0, shade: 0,
  };
  if (time >= TITLE_PORTAL_END) return {
    visible: false, phase: 'gone'         , width: 0, height: 0,
    angle: 0, apertureOffset: 0, depth: 0, opening: 0, shade: 0,
  };
  const grow = ease((time - TITLE_PORTAL_START) / .24);
  const turn = ease((time - TITLE_PORTAL_START) / .16);
  const closeScale = 1 - ease((time - CLOSE_START) / (TITLE_PORTAL_END - CLOSE_START));
  const diameter = 14 + 26 * grow;
  const width = diameter * (1 - .27 * turn) * closeScale;
  const height = diameter * closeScale;
  return {
    visible: true,
    phase: time >= CLOSE_START ? 'closing'          : time < 14.64 ? 'opening'          : 'open'         ,
    width, height,
    // Negative local X points diagonally towards the name: (-.84, -.54).
    angle: 33 * Math.PI / 180 * turn,
    apertureOffset: -2.5 * grow * closeScale,
    depth: 0,
    opening: ease((time - 14.44) / .20) * (1 - ease((time - CLOSE_START) / .075)),
    shade: 0,
  };
}

/** Local surface centre is (60, 60) at the default logical size of 120 px. */
export function drawTitlePortal(ctx                          , time        , size = 120) {
  const pose = portalAt(time);
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  if (!pose.visible) { ctx.restore(); return; }
  ctx.translate(size * .5, size * .5);
  ctx.scale(size / 120, size / 120);
  if (pose.phase === 'dot') {
    ctx.fillStyle = '#ee4d33';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); return;
  }
  const rx = pose.width * .5, ry = pose.height * .5;
  ctx.rotate(pose.angle);
  const ellipse = (x        , y        , xRadius        , yRadius        ) => {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(.001, xRadius), Math.max(.001, yRadius), 0, 0, Math.PI * 2);
  };
  ctx.fillStyle = '#ee4d33';
  ellipse(0, 0, rx, ry); ctx.fill();

  if (pose.opening > .001 && rx > .05 && ry > .05) {
    // One flat drawn aperture opens towards upper-left. The letter target
    // remains at the surface centre and the glyphs are painted above this shape.
    const innerRx = rx * .62 * pose.opening;
    const innerRy = ry * (.42 + .24 * pose.opening);
    ctx.fillStyle = '#cf3026';
    ellipse(pose.apertureOffset, 0, innerRx, innerRy); ctx.fill();
  }
  ctx.restore();
}
