import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RotateCcw } from "lucide-react";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { guide } from "./voice-copy";
import { createRunner } from "./voice-runner";

function Emblem({ i }: { i: number }) {
  if (i === 0)
    return (
      <>
        {[-2, -1, 0, 1, 2].map((n) => (
          <g
            key={n}
            transform={"translate(" + n * 7 + " " + n * -9 + ") rotate(" + (n * 10 - 12) + ") scale(.63)"}
          >
            <path
              fill="var(--paper)"
              d="M-70 -54Q-35 -61 0 -36Q35 -61 70 -54V54Q31 46 0 70Q-31 46 -70 54Z M0 -36V70"
            />
          </g>
        ))}
      </>
    );
  if (i === 1)
    return (
      <>
        {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
          <ellipse key={n} rx="33" ry="74" transform={"rotate(" + n * 10 + ")"} />
        ))}
      </>
    );
  return (
    <>
      <circle r="14" fill="currentColor" />
      {Array.from({ length: 20 }, (_, j) => (
        <path d="M0 27V68" key={j} transform={"rotate(" + j * 18 + ")"} />
      ))}
    </>
  );
}

export function Tickets({ language }: { language: UiLanguage }) {
  const w = guide[language],
    [top, select] = useState(-1);
  return (
    <div className="wg-art wg-tickets">
      {[w.fair, w.books, w.slam].map((title, i) => (
        <div
          key={title}
          className="wg-slot"
          style={{ "--slot": i, zIndex: top === i ? 5 : i + 1 } as CSSProperties}
        >
          <button aria-pressed={top === i} onClick={() => select(top === i ? -1 : i)} className="wg-ticket">
            <svg viewBox="0 0 906 294" aria-hidden="true">
              <path
                d="M3 3H903V115a32 32 0 0 0 0 64V291H3V179a32 32 0 0 0 0 -64Z"
                strokeWidth="3"
                fill="var(--paper)"
                stroke="currentColor"
              />
              <g stroke="currentColor" fill="none">
                <path strokeDasharray="10 9" strokeWidth="2.5" d="M731 8V287" />
                <g strokeWidth="3" transform="translate(813 147)">
                  <g className="wg-seal">
                    <Emblem i={i} />
                  </g>
                </g>
                <g strokeWidth="1.45" transform="translate(53 213)">
                  {Array.from({ length: 27 }, (_, j) => (
                    <path
                      key={j}
                      d={"M0 " + (j - 13) * 3 + " Q147 " + (60 - 6 * j) + " 304 0 T611 " + (j * 3 - 41)}
                    />
                  ))}
                </g>
              </g>
            </svg>
            <span>{title}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

export function KidsPreview({ language }: { language: UiLanguage }) {
  const w = guide[language];
  const stage = useRef<HTMLCanvasElement>(null);
  const [version, replay] = useState(0);
  useEffect(() => {
    const canvas = stage.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) {
      canvas.hidden = true;
      return;
    }
    const snow = new Image(),
      brand = new Image();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      elapsed = 0,
      cancelled = false,
      previous = 0;
    let draw: ((t: number) => void) | undefined;
    function advance(time: number) {
      if (!draw || document.hidden || cancelled) return;
      if (previous) elapsed += Math.min(0.08, (time - previous) / 1000);
      previous = time;
      if (reduce.matches) elapsed = 4.8;
      draw(elapsed);
      if (elapsed >= 2.84 && canvas && !canvas.hasAttribute("data-landed"))
        canvas.setAttribute("data-landed", "");
      if (elapsed < 4.8) frame = requestAnimationFrame(advance);
    }
    function resume() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (!document.hidden && !cancelled) frame = requestAnimationFrame(advance);
    }
    snow.src = "/voices/winter.webp";
    brand.src = "/voices/letters.svg";
    Promise.all([snow.decode(), brand.decode()])
      .then(() => {
        if (cancelled) return;
        draw = createRunner(g, snow, brand);
        resume();
      })
      .catch(() => {
        if (!cancelled) canvas.hidden = true;
      });
    reduce.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [version]);
  return (
    <>
      <div className="wg-sky" key={version}>
        <canvas ref={stage} width="1080" height="1750" aria-hidden="true" />
        <img className="wg-kids-fallback" src="/voices/kids.svg" alt="" />
        <h1 className="wg-verse">
          <span className="wg-hidden">{w.kids} </span>
          <span>{w.kidsFirst}</span> <span>{w.kidsMid}</span> <em>{w.kidsEnd}</em>
        </h1>
      </div>
      <button className="wg-rerun" aria-label={w.replayStar} onClick={() => replay((i) => i + 1)}>
        <RotateCcw />
      </button>
    </>
  );
}
