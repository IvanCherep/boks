import { ribbonPose } from "./tieback";
import { velvetBounds, beyondWing } from "./curtain-shape";
import type { Drape } from "./drape";
import type { Curtain } from "./curtain-gl";

// Software path for devices without a WebGL context. Map horizontal strips of
// the velvet to the same moving selvedge, so pleats converge at the binding.
export function softwareCurtain(
  canvas: HTMLCanvasElement,
  src: string,
): Curtain | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const photo = new Image();
  let settled = () => {};
  const ready = new Promise<void>((resolve) => { settled = resolve; });
  let last: Drape | undefined;
  let opening = 0;
  const render = (s: Drape, open: number) => {
    opening = open;
    last = s;
    if (!photo.naturalWidth) return;
    const scale = Math.min(
      devicePixelRatio || 1,
      2,
      Math.sqrt(1_800_000 / (s.width * s.height)),
    );
    const w = Math.ceil(s.width * scale),
      h = Math.ceil(s.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);
    const knot = s.panels[0].binding();
    const plate = velvetBounds(s.width, s.height);
    const hidden = beyondWing(s.width, s.height, open) * scale;
    const sourceWidth = photo.naturalWidth * plate.span;
    const sourceX = photo.naturalWidth * plate.left;
    const step = h > 960 ? 2 : 1;
    for (let i = 0; i < h; i += step) {
      const t = (i + 0.5 * step) / h;
      const x = s.edge(t) * scale;
      const sy = photo.naturalHeight * (plate.top + (plate.drop * i) / h);
      ctx.drawImage(
        photo,
        sourceX,
        sy,
        sourceWidth,
        (photo.naturalHeight * plate.drop * step) / h,
        -hidden,
        i,
        x + hidden,
        step,
      );
    }
    ctx.globalCompositeOperation = "source-atop";
    // A soft pool on the wing, with a warm return below the binding.
    const pool = ctx.createRadialGradient(
      0.28 * w,
      0.24 * h,
      0,
      0.28 * w,
      0.24 * h,
      0.62 * Math.max(w, h),
    );
    pool.addColorStop(0, "#2a051000");
    pool.addColorStop(1, "#1c01083f");
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, w, h);
    const light = ctx.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, "#21051161");
    light.addColorStop(0.25, "#3100000a");
    light.addColorStop(knot.y / s.height, "#20030a58");
    light.addColorStop(0.76, "#29010a66");
    light.addColorStop(1, "#100103af");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    const tape = ribbonPose(s.width, s.height, open, knot.x, knot.y);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, tape.y + tape.h * 0.49);
    ctx.lineTo(tape.x, tape.y + tape.h * 0.49);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0e000635";
    for (const width of [0.82, 0.48, 0.22]) {
      ctx.lineWidth = tape.h * width;
      ctx.stroke();
    }
    ctx.restore();
    if (open > 0 && s.width <= s.height) {
      const shade = ctx.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0.49, "transparent");
      shade.addColorStop(0.78, "rgba(5,0,0," + 0.91 * open + ")");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = "source-over";
    if (!canvas.hasAttribute("data-rendered")) canvas.setAttribute("data-rendered", "2d");
  };
  photo.onload = () => {
    if (last) render(last, opening);
    settled();
  };
  photo.onerror = () => settled();
  photo.src = src;
  return {
    render,
    ready,
    destroy() {
      settled();
      last = undefined;
      photo.onload = null;
    },
  };
}
