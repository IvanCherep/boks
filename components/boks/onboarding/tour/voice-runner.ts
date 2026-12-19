// Rig, vector contours and running cycle from the boks Kids campaign master.
// This module is initialised on the client after the two scene images load.
const outlines = [
  "M139 0C218 0 278 78 278 181C278 278 221 356 138 356C60 356 0 279 0 182C0 78 59 0 139 0Z",
  "M139 8C214 8 270 85 270 181C270 273 216 348 138 348C65 348 8 275 8 182C8 84 63 8 139 8Z",
  "M119 194C116 222 105 247 85 265C82 268 80 266 77 268C70 273 65 286 72 293C77 299 102 298 120 298C128 298 133 297 134 293C136 287 130 279 124 277C118 275 110 277 102 277Q96 277 100 272C118 253 132 230 139 202Z",
  "M149 201C170 220 186 246 191 266C192 274 192 279 197 279C201 280 205 276 210 272L233 255C242 248 247 240 243 232C238 222 226 222 217 232L204 247Q201 251 199 247C191 228 181 213 171 198Z",
  "M108 129Q113 86 120 53Q121 46 125 51L162 109Q200 97 225 92Q231 91 228 96L186 153Q200 184 209 212Q211 218 205 216L139 202L79 238Q72 242 75 235L94 186Q57 172 38 162Q32 159 39 156Z",
  "M135 121C128 118 122 128 122 137C122 146 128 152 135 149C141 147 144 137 142 130C141 135 136 136 133 133C130 130 131 124 135 121ZM154 110C146 109 143 119 145 127C147 135 153 138 158 135C163 132 164 124 161 117C160 122 156 123 153 120C151 117 151 113 154 110Z",
];
const { sin, cos, exp, sqrt, min, max, floor, PI } = Math,
  T = PI * 2;
const white = "#fff8e8",
  ink = "#20221c",
  yellow = "#ffea2c";
const cap = (x: number) => max(0, min(1, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const lin = (a: number, b: number, x: number) => cap((x - a) / (b - a));
const smooth = (p: number) => p * p * (3 - 2 * p);
const s = (a: number, b: number, x: number) => smooth(lin(a, b, x));
const fast = (a: number, b: number, x: number) => 1 - (1 - lin(a, b, x)) ** 4;
const ga = (x: number) => exp(-x * x);
const rand = (n: number) => {
  const v = sin(57.572 * n + 2.1) * 42123.21;
  return v - floor(v);
};
const W = 1080,
  C = W / 2;
export function createRunner(
  g: CanvasRenderingContext2D,
  winter: HTMLImageElement,
  kidletters: HTMLImageElement,
) {
  const star = outlines.map((v) => new Path2D(v));
  function push(x = 0, y = 0, z = 1, rot = 0, al = 1) {
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (z !== 1) g.scale(z, z);
    if (al < 1) g.globalAlpha *= cap(al);
  }
  function pop() {
    g.restore();
  }
  function paint(c?: string | null, edge?: string, lw = 1) {
    if (c) {
      g.fillStyle = c;
      g.fill();
    }
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = lw;
      g.stroke();
    }
  }
  function circle(x: number, y: number, r: number, c?: string | null, edge?: string, lw = 1) {
    g.beginPath();
    g.arc(x, y, max(r, 0), 0, T);
    paint(c, edge, lw);
  }
  function path(p: string | Path2D, f: string, stroke?: string | null, w = 1) {
    if (typeof p === "string") p = new Path2D(p);
    g.fillStyle = f;
    g.fill(p);
    if (stroke) {
      g.lineWidth = w;
      g.strokeStyle = stroke;
      g.stroke(p);
    }
  }
  // Independently articulated original logo outlines in the star's own coordinate space.
  function badge(x: number, y: number, k: number) {
    push(x, y, k);
    g.translate(-139, -178);
    path(star[0], ink);
    path(star[1], yellow);
    pop();
  }
  function glint(x: number, y: number, r: number, theta: number, col: string) {
    if (r < 0.02) return;
    push(x, y, r, theta);
    path("M0 -1 Q.085 -.1 1 0 Q.09 .1 0 1 Q-.09 .1 -1 0 Q-.09 -.1 0 -1Z", col);
    pop();
  }
  // The ground is a turning circle. The camera tracks the runner, so the
  // feet need to move backwards at the speed of the surface during stance.
  const snowR = 1260,
    starScale = 1.86,
    period = 0.54;
  const orbitSpeed = 224 / period,
    screenSpeed = 155;
  // The point of rotation in flight is the ink star's centre, never its feet.
  // Last heel-strike, load, toe-off, forward somersault, absorption, recovery.
  const launch = 0.32 + 3.296 * period,
    land = launch + 0.936;
  const letterSize = 908 / 2210,
    mascotSize = letterSize * 1.5;
  const logoY = 442;
  function summit(u: number) {
    return 1275 + 195 * s(launch - 0.04, land + 0.14, u);
  }
  // Hold the last two steps in the left third, tracking the snow under the feet.
  function runPos(u: number) {
    return (screenSpeed * (u - 2.46) + 12 * sin((u - 1.1) * 2.6) - 135 * s(0.53, 2.27, u)) / snowR;
  }
  function groundPos(u: number): number {
    const t = u - launch;
    if (t <= 0) return runPos(u) - (u * orbitSpeed * starScale) / snowR;
    const drag = (orbitSpeed * starScale) / snowR - (runPos(launch) - runPos(launch - 0.001)) * 1000;
    return groundPos(launch) - (drag * (1 - exp(-2.9 * t))) / 2.9;
  }
  // Local ankle x, clearance from surface and shoe angle through two steps.
  // Contact, compression, toe roll, recovery, knee drive, reach, contact.
  const keys = [
    [0, 34, 0, -0.12],
    [0.095, 12.8, 0, 0],
    [0.195, -9.6, 0, 0],
    [0.274, -27.3, 0, 0.28],
    [0.355, -47, 15, 0.81],
    [0.46, -65, 53, 1.35],
    [0.55, -59, 68, 1.23],
    [0.68, -9, 57, 0.66],
    [0.78, 32, 38, 0.21],
    [0.88, 51, 17, -0.29],
    [0.958, 43.4, 3.2, -0.24],
    [1, 34, 0, -0.12],
  ];
  function ankle(p: number) {
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1][0] < p) i++;
    const a = keys[i],
      b = keys[i + 1],
      c = keys[i - 1] || [keys[keys.length - 2][0] - 1, ...keys[keys.length - 2].slice(1)],
      d = keys[i + 2] || [keys[1][0] + 1, ...keys[1].slice(1)];
    const h = b[0] - a[0],
      t = (p - a[0]) / h;
    return [1, 2, 3].map(
      (j) =>
        lerp(a[j], b[j], smooth(t)) +
        h * t * (1 - t) * (((1 - t) * (b[j] - c[j])) / (b[0] - c[0]) - (t * (d[j] - a[j])) / (d[0] - a[0])),
    );
  }
  function pad(u: number) {
    const t = u - land;
    if (t <= 0) return 0;
    return 22 * Math.sin(25 * t) * exp(-8.6 * t) * (1 - s(0.38, 0.61, t));
  }
  function runner(u: number, x: number, y: number, k: number, a: number) {
    const t = u - launch,
      p = lin(launch, land, u),
      post = u - land;
    const phase = (min(launch, u) - 0.32) / period,
      beat = 2 * T * phase;
    const load = s(-0.222, -0.096, t) * (1 - s(-0.09, 0.039, t));
    const release = s(-0.104, 0.013, t);
    const drop = cos(beat - 1.65);
    const gather = s(0.07, 0.35, p),
      open = s(0.5, 0.86, p);
    const settle = s(0.87, 0.993, p);
    const spring = pad(u) / 14;
    const blink = ga((t + 0.092) / 0.034) + ga((post - 0.042) / 0.038) + ga((u - 4.24) / 0.051);
    // At extension the toe is planted, the body rises and the second knee leads.
    const hipX = (-5 * sin(phase * T) + load * 3) * (1 - release);
    const freeY = -92 + 8.2 * drop;
    const hipY = lerp(lerp(freeY, -59, load), -109, release) + 10 * open + 9 * spring;
    const angle =
      (0.182 - 0.055 * sin(beat - 0.71) + 0.038 * sin(T * phase)) * (1 - release) +
      load * 0.099 -
      0.026 * (release - gather) +
      0.056 * spring;
    const rimStrength = 1 - s(0.88, 0.996, p);
    const feet = [0, 1].map((i) => {
      const f = phase + 0.5 * i - floor(phase + 0.5 * i);
      const [dx, clear, initialRoll] = ankle(f);
      let roll = initialRoll;
      const rollUp = max(0, 44 * sin(roll) - 2) * (1 - s(0.28, 0.49, f));
      let ax = dx,
        ay = -12 - clear - rollUp + (dx * dx * k) / (2 * snowR);
      const drive = s(-0.085, 0.077, t);
      ax = lerp(ax, i ? 53 : -41, drive);
      ay = lerp(ay, i ? -62 : -30, drive);
      roll = lerp(roll, i ? -0.49 : 0.97, drive);
      // With knees tucked the angular speed increases. Unfold before contact.
      ax = lerp(ax, i ? 15 : -44, gather);
      ay = lerp(ay, i ? -76 : -72, gather);
      roll = lerp(roll, i ? 0.61 : 1.01, gather);
      ax = lerp(ax, i ? 54 : -46, open);
      ay = lerp(ay, i ? -33 : -11, open);
      roll = lerp(roll, i ? -0.88 : 0, open);
      const hx = hipX + (i ? 12 : -12),
        hy = hipY + 1;
      const vx = ax - hx,
        vy = ay - hy,
        length = Math.hypot(vx, vy);
      const bend = sqrt(max(0, 47 * 47 - length * length * 0.25)) * 0.84;
      return {
        hx,
        hy,
        ax,
        ay,
        kx: hx + vx * 0.52 + (vy / length) * bend,
        ky: hy + vy * 0.52 - (vx / length) * bend,
        roll,
      };
    });
    // The takeoff velocity follows the extension of the last step. Scale is
    // perspective foreshortening along depth. The forward roll is about the body.
    if (t <= 0) push(x, y, k, a);
    else {
      // The tour crops 218 units of sky. Leave 38 units above the rotating silhouette.
      const x0 = x + 159 * k * sin(a),
        y0 = y - 159 * k * cos(a);
      const z = 1 + (k / mascotSize - 1) * p;
      const scale = k / z,
        advance = p / (0.78 + 0.22 * p);
      const cx = lerp(x0, 540, advance),
        cy = lerp(y0, logoY - 39 * mascotSize, p) - 1420 * p * (1 - p);
      const roll = T * (0.067 * s(0, 0.325, p) + 0.817 * s(0.124, 0.751, p) + 0.116 * s(0.604, 0.965, p));
      const turn = a * (1 - s(0, 0.29, p)) + roll + 0.074 * spring;
      push(cx, cy + pad(u), scale, turn);
      g.translate(0, 159);
    }
    const heel = settle;
    if (heel > 0) {
      push(-139, -298, 1, 0, heel);
      path(star[2], ink);
      path(star[3], ink);
      pop();
    }
    for (const rim of [true, false]) {
      if (rim && rimStrength <= 0.001) continue;
      const col = rim ? yellow : ink;
      push(0, 0, 1, 0, 1 - heel);
      for (const { hx, hy, ax, ay, kx, ky, roll } of feet) {
        g.beginPath();
        g.moveTo(hx, hy);
        g.quadraticCurveTo(lerp(hx, kx, 0.57) + 4, lerp(hy, ky, 0.57) - 2, kx, ky);
        g.quadraticCurveTo(lerp(kx, ax, 0.49) + 2, lerp(ky, ay, 0.49) + 3, ax, ay);
        paint(null, col, 17.5 + (rim ? 7.3 * rimStrength : 0));
        push(ax, ay, 1, roll);
        path(
          "M-10 -5 Q-7 -12 3 -9 L16 -10 C35 -13 44 -9 46 0 Q49 9 40 10 Q17 13 -5 11 Q-17 10 -10 -5Z",
          col,
          rim ? col : null,
          7.4 * rimStrength,
        );
        pop();
      }
      pop();
      push(hipX + 5 * (1 - release), hipY, 1, angle);
      const stretch =
        0.11 * ga((t - 0.022) / 0.064) - 0.146 * load - 0.117 * spring - 0.012 * drop * (1 - release);
      g.scale(1 / (1 + stretch), 1 + stretch);
      g.translate(-139, -199);
      path(star[4], col, rim ? col : null, 7.5 * rimStrength);
      if (!rim) {
        push(141 + (1 - release), 130 - 3 * load, 1, (-0.04 + 0.045 * cos(beat)) * (1 - release));
        g.scale(1, 1 - 0.96 * blink);
        g.translate(-141, -130);
        path(star[5], white);
        pop();
      }
      pop();
    }
    pop();
  }
  function kids(u: number) {
    g.clearRect(0, 0, 1080, 1920);
    push(0, -218);
    const R = snowR,
      snowTop = summit(u),
      cy = snowTop + R;
    const theta = runPos(min(u, launch)),
      rx = 540 + R * sin(theta),
      ry = cy - R * cos(theta);
    const spin = groundPos(u);
    // Distant trees move slowly. The foreground snow follows the runner's phase.

    push();
    circle(540, cy, R);
    g.clip();
    const width = 1810,
      h = (width * winter.naturalHeight) / winter.naturalWidth;
    g.drawImage(winter, -305 - u * 23, snowTop - 100, width, h);
    const tint = g.createLinearGradient(0, snowTop, 0, 1820);
    tint.addColorStop(0, "#05134a55");
    tint.addColorStop(1, "#071c80c4");
    g.fillStyle = tint;
    g.fillRect(0, snowTop, 1080, 1180);
    g.beginPath();
    g.arc(540, cy, R - 25, PI, 2 * PI);
    g.lineTo(W, cy);
    g.lineTo(0, cy);
    g.closePath();
    g.fillStyle = "#10387b29";
    g.fill();
    pop();
    circle(540, cy, R - 4, null, "#d1e9ff", 8);
    for (let i = 0; i < 380; i++) {
      const a = (i / 380) * T + spin,
        r = R - rand(i + 3) * 105;
      if (cos(a) < 0.86) continue;
      const x = 540 + r * sin(a),
        y = cy - r * cos(a),
        w = 1 + rand(i * 0.37) * 4;
      if (i % 11 === 0) glint(x, y, w * 2.9, -a, white);
      else circle(x, y, w, "#ebfbffbe");
    }
    // A small burst of powder at toe-off. Its source stays fixed to the ground.
    for (let n = 0; n <= 6; n++) {
      const at = 0.32 + period * (0.266 + n / 2),
        age = u - at;
      if (age < 0 || age > 0.57) continue;
      const foot = runPos(at) - 0.007 + spin - groundPos(at);
      for (let j = 0; j < 9; j++) {
        const f = rand(71 * n + j),
          d = rand(51 * n + 17 * j),
          p = age / (0.29 + 0.26 * f);
        if (p > 1) continue;
        const a = foot - d * age * 0.23,
          r = R + 4 + (14 + 62 * f) * 4 * p * (1 - p);
        const x = 540 + r * sin(a),
          y = cy - r * cos(a);
        glint(x, y, (4 + 11 * d) * (1 - p * p), a + age * 6, j % 4 ? white : yellow);
      }
    }
    for (let j = 0; j < 16; j++) {
      const z = rand(j * 5.53),
        x = ((rand(j + 1) * 1550 + 3000 - u * (26 + 46 * z)) % 1480) - 180,
        y = snowTop - 289 + rand(j * 5.23) * 391;
      const alpha = 0.66 + 0.34 * sin(u * 4 + 11 * j);
      glint(x, y, alpha * (4 + 10 * z), 0.15 * sin(j + u), white);
    }
    const jump = lin(launch, land, u),
      shadow = 1 - s(0.0, 0.21, jump);
    if (shadow > 0) {
      push(rx, ry, 1, theta, 0.3 * shadow);
      g.beginPath();
      g.ellipse(0, 10, 86, 11, 0, 0, T);
      paint("#001948");
      pop();
    }

    push();

    const sz = letterSize,
      lx = 540,
      ly = logoY;
    const show = fast(0.07, 0.92, u);
    push(0, 0, 1, 0, show);
    g.drawImage(kidletters, lx - (904 + 139 * 1.5) * sz, ly - 268 * sz, 908, 536 * sz);
    // The badge yields at impact, returning to its original vector geometry.
    const impact = pad(u);
    push(lx, ly + impact);
    g.scale(1 + 0.004 * impact, 1 - 0.003 * impact);
    badge(0, 0, mascotSize);
    pop();
    pop();
    if (u > launch && u < launch + 0.63) {
      // Snow leaves the back of the planted foot; every grain has a separate arc.
      for (let j = 0; j < 31; j++) {
        const v = rand(j + 3.8),
          age = u - launch - 0.03 * rand(j + 0.39);
        if (age < 0) continue;
        const speed = 344 + 652 * rand(j * 2.37);
        const sx = rx + 68 * (v - 0.5) - (117 + 593 * v) * age;
        const sy = ry - speed * age + 1710 * age * age;
        if (sy > cy - sqrt(R * R - (sx - C) ** 2)) continue;
        const q = 1 - s(0.18, 0.58, age);
        glint(sx, sy, (5 + 15 * rand(j + 4)) * q, age * 3 + j, j % 3 ? white : yellow);
      }
    }
    runner(u, rx, ry, starScale, theta);
    if (u > land) {
      const dt = lin(land, land + 0.54, u);
      for (let j = 0; j < 12; j++) {
        const a = (j * T) / 12,
          r = 1 + fast(0, 0.98, dt) * 0.5;
        glint(
          lx + sin(a) * 97 * r,
          ly - 122 * cos(a) * r + dt * dt * 52,
          16 * (1 - dt) * sin(PI * dt),
          0.1 * j,
          j % 2 ? yellow : white,
        );
      }
    }
    pop();
    pop();
  }
  return kids;
}
