import { useEffect, useRef } from "react";

export function Ribbon() {
  return (
    <span className="bv-mark">
      <img src="/voices/wordmark.svg" alt="boks" />
      <i />
    </span>
  );
}

/** Depth drives speed, focus and wind. The frozen frame remains registered with the film. */
export function Snow() {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = surface.current,
      ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0,
      height = 0,
      frame = 0,
      then = 0,
      wind = 0,
      target = 0;
    const flakes = Array.from({ length: 190 }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: Math.pow(Math.random(), 3),
      phase: Math.random() * Math.PI * 2,
    }));
    function draw(now: number) {
      if (!ctx) return;
      const dt = Math.min(0.045, (now - then) / 1000);
      then = now;
      wind += (target - wind) * (1 - Math.exp(-dt * 2.4));
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        const z = f.depth,
          phase = f.phase + now * 0.0008;
        f.x += (dt * ((9 + wind * 64 + 13 * Math.sin(phase)) * (0.26 + z))) / width;
        f.y += (dt * (9 + z * 49)) / height;
        const x = ((f.x + 1) % 1) * (width + 20) - 10,
          y = (f.y % 1) * (height + 20) - 10;
        const r = 0.5 + z * 1.5 + z ** 12 * 3;
        ctx.globalAlpha = (0.45 + 0.28 * Math.sin(phase * 1.62)) * (1 - z ** 5 * 0.65);
        if (r > 2) {
          const light = ctx.createRadialGradient(x, y, 0, x, y, r);
          light.addColorStop(0, "#fff9ed");
          light.addColorStop(1, "#fff9ed00");
          ctx.fillStyle = light;
        } else ctx.fillStyle = "#fff9ed";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    }
    function start() {
      cancelAnimationFrame(frame);
      if (!canvas || !ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      // Not laid out yet (the dialog around it is still closed): drawn at 1x1 and
      // stretched over the screen, every flake was a white flash (2026-12-19).
      if (!width || !height) return;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
      if (!reduce.matches && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function move(event: PointerEvent) {
      target = event.clientX / window.innerWidth - 0.5;
    }
    // Its first report is the size the canvas opens with, the later ones every resize.
    const size = new ResizeObserver(start);
    size.observe(canvas);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", start);
    reduce.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", start);
      reduce.removeEventListener("change", start);
    };
  }, []);
  return <canvas className="bv-snow" ref={surface} aria-hidden="true" />;
}
