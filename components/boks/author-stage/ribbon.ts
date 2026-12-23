import { fastener } from "./puck";
import { letters } from "./wordmark";
import type { Pose } from "./tieback";
type C = CanvasRenderingContext2D;
let master: Path2D;
function logo(c: C, p: Pose) {
  if (p.x + p.logo + p.markW / 2 <= 0) return;
  if (!master) {
    master = new Path2D();
    for (const [dx, d] of letters)
      master.addPath(new Path2D(d), new DOMMatrix().translate(dx - 430, -193));
  }
  c.save();
  c.translate(p.logo, -p.h * 0.005);
  c.scale(p.markH / 386, p.markH / 386);
  c.fillStyle = "#112f44";
  c.fill(master);
  c.restore();
}
function grad(g: CanvasGradient, ...colors: string[]) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function artwork(c: C, p: Pose, pressed: boolean) {
  const { x, h, radius: r } = p;
  const half = Math.PI / 2;
  // The only outer path. The two lines are tangent to the same exact
  // semicircle; the button and type are painted in the same coordinates.
  c.save();
  const left = -x - 2 * h;
  c.beginPath();
  c.moveTo(left, -r);
  c.lineTo(0, -r);
  c.arc(0, 0, r, -half, half);
  c.lineTo(left, r);
  c.closePath();
  c.clip();
  function fill(color: string | CanvasGradient) {
    c.fillStyle = color;
    c.fillRect(left, -h, r - left + 1, 2 * h);
  }
  fill(
    grad(
      c.createLinearGradient(0, -r, 0, r),
      "#ffe633",
      "#ffe123",
      "#ffdb09",
      "#ffd603",
      "#ffd000",
    ),
  );
  // Near the fastener the strip turns imperceptibly toward the light;
  // keep the printed mark and both long edges completely straight.
  const rake = c.createLinearGradient(-h * 2.9, -r, 0.7 * h, 0.55 * r);
  rake.addColorStop(0, "#fffbd000");
  rake.addColorStop(0.46, "#fac00000");
  rake.addColorStop(0.66, "#e681000f");
  rake.addColorStop(0.82, "#fffac82c");
  rake.addColorStop(1, "#ffe51900");
  fill(rake);

  logo(c, p);
  c.imageSmoothingQuality = "high";
  const span = p.stud * 3;
  c.drawImage(fastener(pressed), -span / 2, -span / 2, span, span);
  c.restore();
}
// Translate one cached strip. Its dimensions and printing stay fixed as
// the cloth settles. Repaint only for a resize or a change in pressure.
const baked = new WeakMap<HTMLCanvasElement, string>();
export function paintRibbon(node: HTMLElement, width: number, p: Pose) {
  // The hit area follows the clasp. Keep these per-frame values local to the
  // button so the portrait and velvet never inherit them.
  const band = node.querySelector<HTMLElement>(".ast-ribbon");
  if (!band) return;
  const style = band.style;
  style.setProperty("--tie", p.y + "px");
  style.setProperty("--tape", p.width + "px");
  style.setProperty("--hit", p.hit + "px");
  const canvas = band.querySelector<HTMLCanvasElement>(".ast-ribbon__strip");
  if (!canvas || width <= 0) return;
  const center = width - p.radius;
  canvas.style.transform = "translate3d(" + (p.x - center) + "px,-50%,0)";
  const ratio = Math.min(
    Math.max(2, Math.min(4, devicePixelRatio * 1.55)),
    6144 / (width + 2),
  );
  const pressed = node.hasAttribute("data-contact");
  const stamp = [width, p.h, p.logo, ratio, pressed].join("/");
  if (baked.get(canvas) === stamp) return;
  const c = canvas.getContext("2d");
  if (!c) return;
  const w = Math.ceil((width + 2) * ratio),
    h = 2 * Math.ceil(1.05 * p.h * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = w / ratio + "px";
  canvas.style.height = h / ratio + "px";
  c.resetTransform();
  c.clearRect(0, 0, w, h);
  c.setTransform(ratio, 0, 0, ratio, center * ratio, h / 2);
  artwork(c, { ...p, x: center }, pressed);
  baked.set(canvas, stamp);
}
