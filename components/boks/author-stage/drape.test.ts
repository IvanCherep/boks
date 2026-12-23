import assert from "node:assert/strict";
import { test } from "vitest";
import { openingAt, seconds, travelAt } from "./cue";
import { authorShape, authorTie, beyondWing, curtainEdgeAt, velvetBounds, wideStage } from "./curtain-shape";
import { Drape, H, hang, W } from "./drape";
import { ribbonPose, tabEnd, tapeHeight, waist } from "./tieback";
import { reliefPixels } from "./velvet-light";

// The designers' own checks of the cloth (design v157): the same motion at any frame rate, no jump
// when a pull is let go, the ribbon and its stud always over the edge of the velvet.

function at(width: number, height: number, hz: number, end: number) {
  const s = new Drape(width, height, 0);
  for (let i = 1; i <= Math.round(hz * end); i++)
    s.tick(openingAt(i / hz), 1 / hz);
  return s;
}
{
  test("Velvet settles after opening and has no nonfinite coordinates", () => {
    const s = at(390, 844, 60, seconds() + 0.4);
    assert.equal(s.moving, false);
    for (const p of s.panels) {
      assert.ok(p.p.every(Number.isFinite));
      assert.equal(p.p.length, 3 * (W + 1) * (H + 1));
    }
  });
  test("Velvet gives the same silhouette at 30, 60 and 120 fps", () => {
    const rigs = [30, 60, 120].map((hz) => at(1280, 720, hz, 0.8));
    for (const y of [0.03, 0.24, 0.58, 0.93]) {
      const x = rigs.map((r) => r.edge(y));
      assert.ok(Math.max(...x) - Math.min(...x) < 3, String(x));
    }
  });
}
test("Hem follows the tape after the motor stops, then settles", () => {
  const d = new Drape(1280, 800, 0);
  for (let i = 1; i <= 68; i++) d.tick(i / 68, 1 / 60);
  const [hem, tie] = [d.edge(0.98), d.edge(0.235)];
  for (let i = 0; i < 120; i++) d.tick(1, 1 / 60);
  const delta = hem - d.edge(0.98);
  assert.ok(delta > 15 && delta > 2 * Math.abs(tie - d.edge(0.235)));
  assert.equal(d.moving, false);
});
test("A grip pulls the fabric forward locally and is released without a persistent crease", () => {
  const d = new Drape(390, 844, 0.35);
  const hit = d.panels[0].grab(185, 320);
  const grip = hit.grip!;
  const { node } = grip;
  const z = d.panels[0].p[node + 2];
  grip.x += 0.025;
  grip.y -= 0.018;
  for (let i = 0; i < 20; i++) d.tick(0.35, 1 / 60, hit);
  assert.ok(d.panels[0].p[node + 2] - z > 0.01);
  for (let i = 0; i < 130; i++) d.tick(0.35, 1 / 60);
  assert.ok(Math.abs(d.panels[0].p[node + 2] - z) < 0.003);
  assert.equal(d.moving, false);
});
test("Quick reversals at the seam stay finite across form factors", () => {
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [1920, 1080],
  ]) {
    const d = new Drape(width, height, 1);
    for (let j = 0; j < 14; j++)
      d.tick(j % 2, 0.035, { u: 1, v: 0.5, lift: 0.04 });
    for (let i = 0; i < 160; i++) d.tick(0, 1 / 60);
    assert.equal(d.moving, false);
    for (let i = 0; i <= 40; i++) assert.ok(d.edge(i / 40) >= width - 0.5);
  }
});
test("The unscaled ink clears the stud. The compact clasp retracts with the curtain", () => {
  for (const [w, h] of [
    [320, 568],
    [375, 812],
    [390, 844],
    [430, 932],
    [810, 990],
    [844, 390],
    [1366, 800],
    [1920, 1080],
    [2560, 1080],
  ]) {
    for (let i = 0; i <= 30; i++) {
      const a = i / 30;
      const nominal = authorTie(w, h, a) * h;
      const edge = authorShape(a, w, h).edge;
      for (const pull of [-0.042, 0, 0.042]) {
        const y = nominal + h * pull;
        const t = ribbonPose(w, h, a, edge, y);
        const left = t.x + t.logo - t.markW / 2;
        const right = left + t.markW;
        if (i === 0 || w >= h) assert.ok(left > 0);
        if (i === 30 && w < h) assert.ok(right < 0);
        assert.ok(t.width <= w);
        assert.ok(t.x < edge);
        assert.ok(t.width - edge <= 0.1 * t.h);
        if (a > 0.25) assert.ok(t.width >= edge);
        assert.equal(t.y, y);
        assert.ok(t.hit >= 44);
        assert.ok(right < t.x - t.stud);
        assert.equal(t.markW, ribbonPose(w, h, 0, w, nominal).markW);
        assert.ok(
          Math.abs(t.width - (tabEnd(w, h, a, edge) + tapeHeight(w, h) / 2)) <
            0.001,
        );
      }
    }
  }
});
test("Releasing a diagonal pull leaves no step between the pin and the fabric", () => {
  for (const [w, h] of [
    [390, 844],
    [1430, 890],
  ]) {
    const rig = new Drape(w, h, 1);
    const nominal = authorTie(w, h, 1);
    const hold = { u: 1, v: nominal, lift: 0.036 };
    for (let f = 0; f < 18; f++) rig.tick(1, 1 / 60, hold);
    const pin = rig.panels[0].binding();
    assert.ok(Math.abs(pin.x - rig.edge(pin.y / h)) < 0.01);
    assert.ok(pin.y > h * (nominal + 0.028));
    rig.tick(1, 1 / 60);
    assert.ok(Math.abs(rig.panels[0].binding().y - pin.y) < 0.003 * h);
    for (let f = 0; f < 165; f++) rig.tick(1, 1 / 60);
    assert.ok(!rig.moving);
    assert.ok(Math.abs(rig.panels[0].binding().y - nominal * h) < 0.1);
  }
});
test("Seam stays attached through reversals, including in tall and wide frames", () => {
  for (const [w, h] of [
    [390, 844],
    [1430, 890],
  ]) {
    const rig = new Drape(w, h, 1);
    for (let f = 0; f < 108; f++) {
      const a = 0.5 + 0.5 * Math.cos(f * 0.132);
      rig.tick(a, 1 / 60, {
        u: 1,
        v: authorTie(w, h, a),
        lift: 0.017 * Math.sin(f * 0.07),
      });
      const pin = rig.panels[0].binding();
      assert.ok(
        Math.abs(rig.edge(pin.y / h) - pin.x) < 0.04,
        JSON.stringify([f, rig.edge(pin.y / h), pin]),
      );
      assert.ok(rig.panels[0].p.every(Number.isFinite));
    }
    for (let f = 0; f < 165; f++) rig.tick(1, 1 / 60);
    assert.ok(!rig.moving);
    assert.ok(Math.abs(rig.panels[0].binding().x - waist(w, h)) < 0.1);
  }
});
test("Open curtain clears the phone portrait while keeping the tab usable", () => {
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [440, 854],
  ]) {
    const rig = at(w, h, 60, seconds() + 0.4);
    for (let row = 0; row <= H; row++) {
      const y = row / H;
      assert.ok(curtainEdgeAt(1, w, h, y) <= 0.15 * w);
      assert.ok(rig.edge(y) <= 0.15 * w);
    }
    const pin = rig.panels[0].binding();
    const tab = ribbonPose(w, h, 1, pin.x, pin.y);
    assert.ok(pin.x < 0.085 * w);
    assert.ok(tab.x < pin.x && pin.x < tab.width);
    assert.ok(tab.width < 0.095 * w);
    assert.ok(tab.width - pin.x < 3);
    assert.ok(tab.x + tab.logo + tab.markW / 2 < 0);
    assert.ok(tab.hit >= 44);
  }
});
test("The runners and hem lag behind the pull, then stop without drifting", () => {
  const rig = at(1440, 880, 60, 0.75);
  const rest = new Drape(1440, 880, openingAt(0.75));
  assert.ok(rig.edge(0) - rest.edge(0) > 10);
  assert.ok(rig.edge(0.99) - rest.edge(0.99) > 30);
  const points = rig.panels[0].p;
  for (let i = 46; i <= Math.round(60 * (seconds() + 0.4)); i++) {
    rig.tick(openingAt(i / 60), 1 / 60);
    for (let j = 1; j <= W; j++) assert.ok(points[3 * j] > points[3 * (j - 1)]);
  }
  assert.equal(rig.moving, false);
  const settled = points.slice();
  rig.tick(1, 1 / 60);
  assert.deepEqual(rig.panels[0].p, settled);
});

test("Initial plate samples match the hanging grain including nonuniform rows at the cuff", () => {
  for (const [w, h] of [
    [440, 854],
    [1236, 933],
    [768, 900],
  ]) {
    const p = new Drape(w, h, 0).panels[0].p;
    const plate = velvetBounds(w, h);
    const hidden = beyondWing(w, h, 0);
    const extent = authorShape(0, w, h).edge + hidden;
    const nominal = authorTie(w, h, 0);
    for (let j = 0; j <= H; j++)
      for (let i = 0; i <= W; i++) {
        const k = (j * (W + 1) + i) * 3;
        const offset = (p[k] * h + hidden) / extent;
        assert.ok(Math.abs(i / W - offset) * plate.span < 0.001);
        assert.ok(Math.abs(hang(j, nominal) - p[k + 1]) * plate.drop < 0.009);
      }
  }
});
test("Opening accelerates once and brakes once. Cloth stays beneath the clasp through both directions", () => {
  for (const [w, h] of [
    [320, 568],
    [440, 854],
    [1236, 933],
    [1920, 1080],
  ]) {
    const d = new Drape(w, h, 0);
    let last = Infinity,
      lastSpeed = 0,
      braking = false;
    for (let i = 0; i <= 240; i++) {
      const returnTrip = i > 120;
      const a = returnTrip ? 1 - travelAt((i - 120) / 120) : travelAt(i / 120);
      d.tick(a, 1 / 60);
      const pin = d.panels[0].binding();
      const t = ribbonPose(w, h, a, pin.x, pin.y);
      assert.ok(t.x < d.edge(pin.y / h));
      assert.ok(t.width - d.edge(pin.y / h) < t.h * 0.1);
      assert.ok((returnTrip ? t.x - last : last - t.x) >= -0.001);
      if (i > 0 && !returnTrip) {
        const speed = last - t.x;
        if (speed < lastSpeed - 0.001) braking = true;
        if (braking) assert.ok(speed <= lastSpeed + 0.001);
        lastSpeed = speed;
      }
      last = t.x;
    }
    assert.ok(braking);
  }
});

test("Cap and rounded ribbon end stay concentric with constant clearance on a diagonal pull", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [810, 990],
    [844, 390],
    [1236, 932],
    [1920, 1080],
  ]) {
    const base = ribbonPose(w, h, 0, 1.01 * w, authorTie(w, h, 0) * h);
    for (let i = 0; i <= 100; i++) {
      const a = i / 100,
        edge = authorShape(a, w, h).edge;
      for (const lift of [-0.042, 0, 0.042]) {
        const y = (authorTie(w, h, a) + lift) * h;
        const t = ribbonPose(w, h, a, edge, y);
        assert.equal(t.stud, base.stud);
        assert.equal(t.radius, t.h / 2);
        assert.ok(t.x - t.stud > 0);
        assert.ok(Math.abs(t.width - t.x - t.stud - 0.1 * t.h) < 1e-6);
        assert.equal(t.y, y);
        assert.equal(t.logo, base.logo);
      }
    }
  }
});

test("The visible mark sits between the left edge and the rim on wide screens", () => {
  for (const [w, h] of [
    [1236, 932],
    [1366, 800],
    [1512, 982],
    [1920, 630],
    [2560, 1080],
  ]) {
    const y = authorTie(w, h, 1) * h;
    const t = ribbonPose(w, h, 1, waist(w, h), y);
    const center = t.x + t.logo;
    assert.ok(center > t.markW / 2);
    assert.ok(Math.abs(2 * center - (t.x - t.stud)) < 0.01);
  }
});
test("The desktop portrait clears the velvet and the title starts under the tie", () => {
  const w = 1235,
    h = 929;
  assert.equal(wideStage(w, h), true);
  const y = authorTie(w, h);
  assert.equal(y, 0.56);
  const edge = (atY: number) => curtainEdgeAt(1, w, h, atY) / w;
  assert.ok(Math.abs(edge(0) - 0.25) < 0.005);
  assert.ok(Math.abs(edge(y) - 0.14) < 0.005);
  assert.ok(Math.abs(edge(1) - 0.21) < 0.005);
  assert.ok(authorTie(1280, 560) < y);
  assert.equal(wideStage(440, 854), false);
  assert.equal(wideStage(844, 390), false);
  assert.equal(authorTie(440, 854), 0.468);
});

test("Even cloth has no false light gradient, including against the selvage", () => {
  for (const [w, h] of [
    [32, 18],
    [1, 1],
    [2, 20],
  ]) {
    const input = new Uint8ClampedArray(w * h * 4).fill(95);
    const out = reliefPixels(input, w, h);
    assert.equal(out.length, input.length);
    for (let i = 0; i < w * h; i++) {
      assert.equal(out[i * 4], out[0]);
      assert.equal(out[i * 4 + 1], 128);
      assert.equal(out[i * 4 + 2], 128);
      assert.equal(out[i * 4 + 3], 255);
    }
  }
});
test("The two sides of a pleat have opposite slopes while fine threads are smoothed out", () => {
  const n = 49;
  for (const horizontal of [false, true]) {
    const pixels = new Uint8ClampedArray(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const k = horizontal ? y : x;
        pixels[(y * n + x) * 4] = Math.abs(k - 24) < 5 ? 220 : 30;
      }
    const out = reliefPixels(pixels, n, n);
    const at = (k: number, c: number) => out[(horizontal ? k * n + 24 : 24 * n + k) * 4 + c];
    const slope = horizontal ? 2 : 1;
    assert.ok(at(19, slope) > 128 && at(29, slope) < 128);
    assert.equal(at(24, slope), 128);
    assert.equal(at(19, 3 - slope), 128);
    assert.ok(at(24, 0) > at(19, 0) && at(19, 0) > at(5, 0));
    assert.equal(at(19, 0), at(29, 0));
  }
  const pixels = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < n * n; i++) pixels[i * 4] = (i % 2) * 255;
  const out = reliefPixels(pixels, n, n);
  assert.ok(Math.abs(out[(24 * n + 24) * 4] - out[(24 * n + 25) * 4]) <= 1);
});
test("one acceleration and one brake without reversal at different frame rates", () => {
  for (const hz of [30, 60, 90, 120]) {
    let last = 0,
      speed = 0,
      braking = false;
    for (let i = 1; i < 2 * hz; i++) {
      const next = openingAt(i / hz),
        v = next - last;
      if (v < speed - 1e-8) braking = true;
      if (braking) assert.ok(v <= speed + 1e-8);
      assert.ok(v >= -1e-10);
      last = next;
      speed = v;
    }
    assert.equal(last, 1);
  }
});

test("The tape leads both fans and holds still while the weighted hem finishes the pull", () => {
  for (const hz of [30, 60, 120]) {
    const w = 1240,
      h = 920;
    const rig = at(w, h, hz, 0.9);
    const knot = () => rig.panels[0].binding();
    const pin = knot();
    const y = pin.y / h;
    const above = rig.edge(y - 0.16) - pin.x;
    const below = rig.edge(y + 0.16) - pin.x;
    assert.ok(above > 0.075 * w && below > above);
    assert.ok(rig.edge(y - 0.04) - pin.x < 0.4 * above);
    assert.ok(rig.edge(y + 0.04) - pin.x < 0.4 * below);
    for (let i = Math.round(0.9 * hz) + 1; i <= Math.round(1.74 * hz); i++)
      rig.tick(openingAt(i / hz), 1 / hz);
    const stop = knot(),
      end = rig.edge(0.99);
    for (let i = 0; i < hz * 1.5; i++) rig.tick(1, 1 / hz);
    assert.ok(Math.abs(knot().x - stop.x) < 0.1);
    assert.ok(end - rig.edge(0.99) > 28);
    assert.equal(rig.moving, false);
  }
});

test("A reset clears the momentum of both spans before a new cue", () => {
  const rig = at(390, 844, 60, 0.82);
  rig.reset(0.33);
  const clean = new Drape(390, 844, 0.33);
  for (let i = 1; i < 16; i++) {
    const a = 0.33 + i * 0.022;
    rig.tick(a, 1 / 60);
    clean.tick(a, 1 / 60);
    assert.deepEqual(rig.panels[0].binding(), clean.panels[0].binding());
    for (const y of [0.06, 0.32, 0.68, 0.99])
      assert.ok(Math.abs(rig.edge(y) - clean.edge(y)) < 0.01);
  }
});
