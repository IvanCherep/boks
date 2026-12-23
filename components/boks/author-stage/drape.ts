import { tapeHeight } from "./tieback";
import {
  authorShape,
  beyondWing,
  authorTie,
  curtainEdgeAt,
  clamp,
} from "./curtain-shape";

// Metres are expressed in units of the visible drop. The guides describe the
// runners and binding. Each interval between them can shear, bend and lag.
// The surface represents the envelope of the pleats. Its transverse rest
// distances change when the tape gathers the surplus width into deeper folds.
// This is a guided drape, not a pattern cutter or a self-collision solver.
export const W = 36,
  H = 40,
  stride = W + 1;
const beltRow = 23;
// More rows where the velvet folds against the edges of the strap.
export function hang(j: number, tie: number) {
  const above = j < beltRow;
  const t = Math.abs(j - beltRow) / (above ? beltRow : H - beltRow);
  return tie + (above ? -tie - 0.068 : 1.115 - tie) * t * (0.46 + 0.54 * t);
}
const count = (W + 1) * (H + 1);
const dt = 1 / 180;
export type Hold = {
  u: number;
  v: number;

  grip?: { node: number; x: number; y: number };
  lift?: number;
};
const bell = (x: number) => Math.exp(-x * x);
const idx = (i: number, j: number) => (i + j * stride) * 3;
const guard = (x: number, low: number, high: number) =>
  Math.max(low, Math.min(high, x));

// Projected travel of the two free spans relative to the fastener.
// Integrate at the cloth step, so the same load applies when running the
// cue, catching the ribbon by hand or reversing partway through a pull.
class Span {
  position = 0;
  velocity = 0;
  constructor(
    private frequency: number,
    private damping: number,
  ) {}
  reset(a: number) {
    this.position = a;
    this.velocity = 0;
  }
  step(a: number) {
    const f = this.frequency;
    this.velocity =
      (this.velocity + dt * f * f * (a - this.position)) /
      (1 + 2 * dt * f * this.damping);
    this.position += dt * this.velocity;
  }
  slack(a: number) {
    const delta = a - this.position;
    // A return releases fabric rather than pulling it tight the other way.
    return 0.235 * Math.tanh(delta / 0.235) * (delta < 0 ? 0.39 : 1);
  }
}
class Panel {
  private upper = new Span(13.8, 0.91);
  private hem = new Span(8.8, 0.76);
  readonly p = new Float32Array(3 * count);
  readonly ref = new Float32Array(3 * count);
  private prev = this.p.slice();
  private delta = this.p.slice();
  private vel = this.p.slice();
  private inverseMass = new Float32Array(count);
  private drag = new Float32Array(count);
  private follow = new Float32Array(count);
  private pairs: number[] = [];
  private soft: number[] = [];
  private sag = new Float32Array(count);
  private shear = new Float32Array(count);
  private pleat = new Float32Array(count);
  private load = new Float32Array(count);
  private pull = 0;
  private track = new Float32Array(stride);
  private carriageSpeed = new Float32Array(stride);

  private pressure = new Float32Array(3 * count);
  private stiff = new Float32Array(count);
  private curl = new Float32Array(count);
  private spread = new Float32Array(count);
  private rise = 0;
  private riseRate = 0;

  private ratio: number;
  private epsilon: number;
  energy = 0;
  constructor(
    public width: number,
    public height: number,
  ) {
    this.ratio = width / height;

    this.epsilon = 1e-6;
    const pair = (a: number, b: number, c: number) => {
      this.pairs.push(a, b);
      this.soft.push(c / (dt * dt));
    };
    for (let j = 0; j <= H; j++)
      for (let i = 0; i <= W; i++) {
        const k = idx(i, j),
          n = k / 3,
          u = i / W,
          v = j / H;
        // Warp, weft, bias and two-hop flexion, all compliant.
        if (i) pair(k, k - 3, 0.000042);
        if (j) pair(k, k - 3 * stride, 0.000008);
        if (i && j) pair(k, k - 3 * stride - 3, 0.00016);
        if (i < W && j) pair(k, k - 3 * stride + 3, 0.00016);
        if (j > 1) pair(k, k - 6 * stride, 0.00028);
        if (i > 1) pair(k, k - 6, 0.00043);
        // The heading is pulled by stiff runners. The bottom contains a
        // sewn weight and the leading edge has a doubled return.
        const mass =
          1 + 0.36 * v * v + 0.92 * bell((v - 0.948) / 0.081) + 0.2 * u ** 10;
        this.stiff[n] = 0.158 + 0.093 * u ** 4;
        this.curl[n] =
          0.029 * Math.sin(u * 14.7 + v * 2.1) +
          0.018 * Math.sin(u * 22.4 - 4 * v);
        this.spread[n] = u ** (j < beltRow ? 1.58 : 1.32);
        this.inverseMass[n] = j === 0 || i === 0 ? 0 : 1 / mass;
        const phase = u * 32.5 + 0.54 * Math.sin(u * 13 + v) + v * 0.83;
        this.pleat[n] =
          (Math.cos(phase) + 0.26 * Math.cos(2 * phase + 0.9)) * 0.012;
        this.shear[n] = Math.sin(phase + 0.5) * Math.sin(u * Math.PI) * 0.009;
        this.sag[n] = Math.sin(Math.PI * u) * v;
        this.follow[n] =
          780 * (1 - v) ** 3 + 129 - 31 * v + 9 * Math.cos(phase);
        this.drag[n] = Math.exp(-dt * (9.15 + 4.5 * (1 - v)));
      }
  }
  // The head runs on a track. Runners take up the rail progressively,
  // so reversing the tie first changes the tension in the upper pleats.
  // A stop limits their relative travel and keeps their order intact.
  private advanceTrack() {
    let speed = 0;
    for (let i = 0; i <= W; i++) {
      const k = idx(i, 0),
        target = this.ref[k],
        old = this.track[i];
      const u = i / W,
        omega = 44 + 18 * u + 2 * Math.sin(27 * u);
      const damping = 2 * omega * 0.94;
      const vel =
        (this.carriageSpeed[i] + dt * omega * omega * (target - old)) /
        (1 + dt * damping);
      const range = this.ratio * (0.009 + 0.053 * u);
      const min = i === 0 ? -Infinity : this.track[i - 1] + 0.0006 * this.ratio;
      const x = Math.max(
        min,
        guard(old + vel * dt, target - range, target + range),
      );
      this.carriageSpeed[i] = guard(
        (x - old) / dt,
        -3 * this.ratio,
        3 * this.ratio,
      );
      this.track[i] = x;
      speed = Math.max(speed, Math.abs(this.carriageSpeed[i]) / this.ratio);
    }
    return speed;
  }
  // Signed air load per node using velocities from the previous substep.
  // With no external wind, this term can only remove kinetic energy.
  private air() {
    const p = this.p,
      f = this.pressure,
      v = this.vel;
    for (let j = 1; j <= H; j++) {
      for (let i = 1; i <= W; i++) {
        const k = idx(i, j);
        const l = k - 3,
          r = i < W ? k + 3 : k,
          t = k - 3 * stride,
          b = j < H ? k + 3 * stride : k;
        const ux = p[r] - p[l],
          uy = p[r + 1] - p[l + 1],
          uz = p[r + 2] - p[l + 2];
        const vx = p[b] - p[t],
          vy = p[b + 1] - p[t + 1],
          vz = p[b + 2] - p[t + 2];
        const nx = uy * vz - uz * vy,
          ny = uz * vx - ux * vz,
          nz = ux * vy - uy * vx;
        const length = Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-15);
        const vn = (v[k] * nx + v[k + 1] * ny + v[k + 2] * nz) / length;
        const pressure =
          (-vn * Math.min(18, 1.8 + 4.6 * Math.abs(vn))) / length;
        f[k] = pressure * nx;
        f[k + 1] = pressure * ny;
        f[k + 2] = pressure * nz;
      }
    }
  }
  // Rest envelope of the pleats. The upper part curves towards the
  // runners, while the lower fan hangs from the strap.
  private guide(open: number, reset = false) {
    const { width: w, height: h, ratio: r } = this;
    const shape = authorShape(open, w, h);
    const tie = authorTie(w, h, open);
    const off = beyondWing(w, h, open) / h;
    // Cap the angle pulled off vertical on very wide stages. The hand is
    // the driver; no spring or easing is applied to the pin itself.
    const crank = Math.min(r, 1.58);
    const headTravel = crank * 0.74 * this.upper.slack(open);
    const skirtTravel = crank * 0.94 * this.hem.slack(open);
    const load = clamp(0.86 * open + Math.max(0, skirtTravel) * 2.4);
    const half = (tapeHeight(w, h) * 0.52) / h;

    const p = this.ref,
      a = open;
    // Only the fastened end rises on the pull. The ribbon feeds at the wing.
    const arch = Math.min(r, 1) * 0.016 * a * (1 - a) ** 2 * 6.75;
    for (let j = 0; j <= H; j++) {
      const v = j / H;
      const row = hang(j, tie);
      const edge = curtainEdgeAt(a, w, h, row, shape) / h;
      const t = bell((row - tie) / 0.145);

      const l = row - tie,
        top = l < 0;
      const gap = Math.max(0, Math.abs(l) - half);
      const travel = top ? headTravel : skirtTravel;
      const reach = clamp(gap / ((top ? tie : 1 - tie) - half));
      const fanOut =
        (0.39 * (1 - Math.exp(-reach * 4)) + 0.61 * reach) * travel;
      const atTie = Math.exp(-Math.abs(l) * 11);
      const waist = bell(gap / 0.046);
      const roll = bell((gap - 0.039) / 0.031) * load;
      const neck = load * waist;
      const core = shape.edge / h;
      const toRail = top ? clamp((tie - row) / (tie + 0.068)) ** 1.45 : 0;
      for (let i = 0; i <= W; i++) {
        const k = idx(i, j),
          n = k / 3,
          u = i / W;
        const d = this.pleat[n];
        const fan = this.spread[n];
        const lateral = this.curl[n];
        const curl = (0.033 * a * t + 0.34 * a * lateral) * u * (1 - u);
        // The wings take up spare material as the ring travels. Folds fan
        // out non-uniformly, with a narrower bunch beneath the binding.
        // Gather first at the leading edge. Runners near the wing start
        // their travel more slowly, taking in the pleats progressively.
        // The loose part is almost at rest. The material already collected
        // by the tie advances with it. Smooth the contact front over several
        // intervals to avoid a moving hard crease or any travelling oscillation.
        const drawn = a * u,
          available = (1 - a) * (1 - u);
        const collect =
          (drawn * available) /
          Math.sqrt(Math.sqrt(drawn ** 4 + available ** 4 + 0.00018));
        const uptake =
          r * ((0.68 + 0.055 * atTie) * collect + 0.035 * drawn * available);
        p[k] =
          (core + off) * (u + curl) +
          uptake -
          off +
          (edge - core + fanOut) * fan +
          // The tape narrows the distance between pleat crests locally.
          // At both mouths the spare cloth rounds forward into the light.
          Math.min(0.036, r * 0.041) * (neck - 0.25 * roll) * u * (1 - u) +
          this.shear[n] *
            Math.min(1, r) *
            (0.064 + 0.32 * a) *
            (1 - 0.76 * atTie);
        if (j === 0 && reset) this.track[i] = p[k];
        else if (j > 0 && toRail > 0)
          p[k] += toRail * (this.track[i] - p[idx(i, 0)]);
        const looseness = 1 - atTie;
        const bow = a * (top ? 0.158 : 0.045) * u * (1 - u) * looseness;
        const incline = Math.max(-0.016, (u - 1) * 0.032) * atTie * a;
        p[k + 1] =
          row -
          arch * u * t +
          incline +
          bow +
          looseness * (0.21 * d + 0.006 * this.sag[n]);
        p[k + 2] =
          (d * (0.72 + a * (0.62 + 0.18 * t) + 0.36 * roll) +
            a * 0.038 * u * (1 - u)) *
            (1 - 0.72 * neck) +
          (0.01 * roll - 0.012 * neck) * fan -
          0.006 * this.sag[n];
      }
    }
  }
  reset(open: number) {
    this.pull = open;
    this.upper.reset(open);
    this.hem.reset(open);
    this.carriageSpeed.fill(0);
    this.rise = this.riseRate = 0;
    this.guide(open, true);
    this.p.set(this.ref);
    this.prev.set(this.ref);
    this.vel.fill(0);
    this.energy = 0;
  }
  // Select a material point once, so reversing direction does not change folds.
  grab(x: number, y: number): Hold {
    let best = Infinity,
      point = 0;
    for (let k = 0; k < this.p.length; k += 3) {
      const distance =
        (this.p[k] - x / this.height) ** 2 +
        (this.p[k + 1] - y / this.height) ** 2;
      if (distance < best) {
        point = k;
        best = distance;
      }
    }
    const u = ((point / 3) % stride) / W,
      v = hang(
        Math.floor(point / 3 / stride),
        authorTie(this.width, this.height, this.pull),
      );
    return {
      u,
      v,
      grip: { node: point, x: this.p[point], y: this.p[point + 1] },
    };
  }
  step(open: number, hold?: Hold) {
    const r = this.ratio,
      p = this.p,
      old = this.prev,
      v = this.vel,
      q = this.ref;

    this.pull = open;
    this.upper.step(open);
    this.hem.step(open);
    this.guide(this.pull);
    const trackSpeed = this.advanceTrack();
    for (let i = 0; i <= W; i++) q[idx(i, 0)] = this.track[i];
    this.air();
    const lift = authorTie(this.width, this.height, this.pull);
    // Let go of a displaced loop without teleporting it back to the track.
    {
      const hand = hold?.lift !== undefined;
      const wanted = hold?.lift ?? 0;
      const frequency = hand ? 56 : 18;
      this.riseRate +=
        (frequency * frequency * (wanted - this.rise) -
          frequency * (hand ? 1.7 : 1.25) * this.riseRate) *
        dt;
      this.rise += dt * this.riseRate;
    }
    const holdU = hold?.u ?? 1;
    const holdV = hold?.v ?? lift;
    const grab = hold?.grip;
    const dx = grab ? guard(grab.x - q[grab.node], -0.065 * r, 0.065 * r) : 0;
    const dy = grab ? guard(grab.y - q[grab.node + 1], -0.051, 0.051) : 0;
    for (let j = 0; j <= H; j++) {
      const row = hang(j, lift);
      const press = hold ? bell((row - holdV) / 0.14) : 0;
      const tie = bell((row - lift) / 0.13);
      for (let i = 0; i <= W; i++) {
        const k = idx(i, j),
          n = k / 3,
          u = i / W;
        const tape = tie * u * u;
        const hit = press * bell((u - holdU) / (grab ? 0.137 : 0.192));
        q[k + 1] += this.rise * tie * u;
        if (hit > 1e-5) {
          q[k] += hit * dx;
          q[k + 1] += hit * dy;
          q[k + 2] += hit * (grab ? 0.033 : 0.004);
          // A local pinch raises the nap, deepening the two adjoining valleys.
          if (grab)
            q[k + 2] -=
              0.016 * press * bell((Math.abs(u - holdU) - 0.126) / 0.06);
        }
        const weight = this.inverseMass[n];
        const fixed = j === 0 || i === 0 || (j === beltRow && i === W);
        const rate = this.follow[n] + tape * 2700 + hit * 4800;
        const influence = weight * rate * dt;
        const damping = this.drag[n] * Math.exp(-dt * (tape * 42 + hit * 77));
        this.load[n] = fixed ? 0 : weight * (1 - 0.89 * Math.max(hit, tape));
        for (let c = k; c <= k + 2; c++) {
          old[c] = p[c];
          if (fixed) {
            p[c] = q[c];
            continue;
          }
          const force = (c === k + 1 ? 0.83 : 0) + weight * this.pressure[c];
          v[c] = damping * (v[c] + (q[c] - p[c]) * influence + force * dt);
          p[c] += dt * v[c];
        }
      }
    }
    const links = this.pairs;
    // One XPBD sweep per substep (lambda starts at 0), from the hem up.
    const length = links.length;
    for (let ii = 0; ii < length; ii += 2) {
      const e = length - ii - 2,
        a = links[e],
        b = links[e + 1];
      const wa = this.load[a / 3],
        wb = this.load[b / 3];
      const x = p[a] - p[b],
        y = p[a + 1] - p[b + 1],
        z = p[a + 2] - p[b + 2];
      const dx = q[a] - q[b],
        dy = q[a + 1] - q[b + 1],
        dz = q[a + 2] - q[b + 2];
      const f =
        (1 -
          Math.sqrt(
            (dx * dx + dy * dy + dz * dz + this.epsilon) /
              (x * x + y * y + z * z + this.epsilon),
          )) /
        (wa + wb + this.soft[e / 2]);
      p[a] -= wa * f * x;
      p[b] += wb * f * x;
      p[a + 1] -= wa * f * y;
      p[b + 1] += wb * f * y;
      p[a + 2] -= wa * f * z;
      p[b + 2] += wb * f * z;
    }
    {
      // A turned edge resists a kink. Distribute curvature of the displacement
      // along the warp, leaving the cut pattern and binding point intact.
      const inc = stride * 3;
      const d = this.delta;
      for (let k = 0; k < p.length; k++) d[k] = p[k] - q[k];
      for (let j = 1; j < H; j++) {
        for (let i = 1; i <= W; i++) {
          if (j === beltRow && i === W) continue;
          const n = idx(i, j);
          const amount = this.stiff[n / 3];
          for (let k = n; k < n + 3; k++) {
            const lateral =
              i === W ? 0 : 0.074 * (d[k - 3] + d[k + 3] - 2 * d[k]);
            const bend =
              amount * (d[k - inc] + d[k + inc] - 2 * d[k]) + lateral;
            p[k] += (k === n + 2 ? 0.4 : 1) * bend;
          }
        }
      }
    }
    let max = 0;
    for (let j = 0; j <= H; j++) {
      for (let i = 0; i <= W; i++) {
        const k = idx(i, j),
          n = k / 3;
        const lock =
          this.load[n] === 0
            ? 1
            : Math.max(0, 1 - this.load[n] / this.inverseMass[n]);
        for (let c = k; c <= k + 2; c++) {
          const d = c === k ? r : 1;
          const maxLag = (c === k + 2 ? 0.039 : 0.19 * d) * (1 - 0.99 * lock);
          const diff = p[c] - q[c];
          // Soft travel limits keep the selvedge behind the hand on a flick.
          if (j > 0 && Math.abs(diff) > maxLag)
            p[c] = q[c] + Math.sign(diff) * maxLag;
          // Under violent pulls the seam may trail. It must never double
          // back through the previous material row and expose a sawtooth.
          if (j > 0 && i > 0 && !(i === W && j === beltRow) && c === k) {
            const above = c - 3 * stride;
            const bound = Math.max(0.002, (q[c + 1] - q[above + 1]) * 0.72 * r);
            p[c] =
              q[c] +
              guard(
                p[c] - q[c],
                p[above] - q[above] - bound,
                p[above] - q[above] + bound,
              );
          }
          // The packed pleats stack behind the fastening. Limit their lag
          // by the remaining space so they cannot push the stud off its path.
          if (c === k && j === beltRow && i < W) {
            const free = q[idx(W, j)] - q[k];
            p[k] = Math.min(p[k], q[k] + Math.max(0, free) * 0.4);
          }
          if (c === k && i > 0) p[c] = Math.max(p[c], p[k - 3] + 0.00023 * r);
          if (c === k + 1 && j > 0)
            p[c] = Math.max(p[c], p[c - 3 * stride] + 0.0005);
          v[c] = guard((p[c] - old[c]) / dt, -4 * d, 4 * d);
          max = Math.max(max, Math.abs(v[c]) / d);
        }
      }
    }
    this.energy = Math.max(
      max,
      trackSpeed,
      Math.abs(this.riseRate),
      Math.abs(this.upper.velocity),
      Math.abs(this.hem.velocity),
    );
  }
  binding() {
    const k = idx(W, beltRow);
    const h = this.height;
    return {
      x: h * this.p[k],
      y: h * this.p[k + 1],
    };
  }
  // Physical silhouette at an input coordinate, including residual swing.
  edge(t: number) {
    const end = H;
    const coord = (i: number) => this.p[idx(W, i) + 1];
    const point = (i: number) => this.p[idx(W, i)] * this.height;
    let i = 1;
    while (i < end && coord(i) < t) i++;
    const f = clamp(
      (t - coord(i - 1)) / Math.max(1e-6, coord(i) - coord(i - 1)),
    );
    return point(i - 1) * (1 - f) + point(i) * f;
  }
}
export class Drape {
  readonly panels: Panel[];
  private rem = 0;
  private previous: number;
  private quiet = 0;
  constructor(
    public width: number,
    public height: number,
    open: number,
  ) {
    this.previous = open;
    this.panels = [new Panel(width, height)];
    this.reset(open);
  }
  reset(open: number) {
    this.rem = 0;
    this.quiet = 1;
    this.previous = open;
    for (const p of this.panels) p.reset(open);
  }
  tick(open: number, seconds: number, hold?: Hold) {
    if (!hold && !this.moving && open === this.previous) return;
    if (hold || open !== this.previous) this.quiet = 0;
    const elapsed = Math.min(0.085, Math.max(0, seconds));
    this.rem += elapsed;
    const frames = Math.floor((this.rem + 1e-9) / dt);
    if (!frames) return;
    this.rem -= frames * dt;
    let speed = 0;
    for (let f = 1; f <= frames; f++) {
      const pos = this.previous + ((open - this.previous) * f) / frames;
      for (const p of this.panels) {
        p.step(pos, hold);
        speed = Math.max(speed, p.energy);
      }
    }
    this.quiet =
      speed < 0.004 && Math.abs(this.previous - open) < 1e-5
        ? this.quiet + elapsed
        : 0;
    this.previous = open;
  }
  get moving() {
    return this.quiet < 0.045;
  }
  edge(y: number) {
    return this.panels[0].edge(y);
  }
}
