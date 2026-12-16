import { ImageResponse } from "next/og";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { asset, remembered } from "@/app/b/[id]/curtain-render";
import { cardHeight, cardWidth, paintPicture } from "@/lib/boks/author-books/card-raster";
import { cardAddress, cardImageTemplate, cardNameLayout } from "./model";

/**
 * A визитка's link picture, 1200x630 JPEG: the card on its dark stage, with
 * the author's name printed on it, so a link to the card previews as the card
 * (the user, 2026-12-16).
 *
 * Cheap by design, like the book card (`author-books/card-render.tsx`): the
 * stage and the blank card are one fixed picture (`card-ground-1200x630.jpg`,
 * see `public/share/README.md`), decoded once per process; the image renderer
 * draws only the words, on a transparent layer the size of the card; one
 * picture per name, kept in memory (`remembered`).
 */

const assets = {
  ground: "/share/card/card-ground-1200x630.jpg",
  display: "/share/fonts/source-serif-4-display-700.ttf",
  serif: "/share/fonts/source-serif-4-400.ttf",
  italic: "/share/fonts/source-serif-4-italic.ttf",
} as const;

/** Where the card lies on the ground, as Chromium drew it (a two-line name, the usual): 860 x 491 at (170, 76); 1cqi = 8.6 px. */
const card = { left: 170, top: 76, width: 860, height: 491 } as const;
const cqi = card.width / 100;

type Fixed = { ground: Uint8Array; display: ArrayBuffer; serif: ArrayBuffer; italic: ArrayBuffer };
let fixed: Promise<Fixed> | undefined;

function loadFixed(request: Request) {
  fixed ??= Promise.all([asset(assets.ground, request), asset(assets.display, request), asset(assets.serif, request), asset(assets.italic, request)])
    .then(([ground, display, serif, italic]) => {
      const decoded = jpeg.decode(new Uint8Array(ground), { useTArray: true, formatAsRGBA: true });
      if (decoded.width !== cardWidth || decoded.height !== cardHeight) throw new Error("Card ground has the wrong size");
      return { ground: decoded.data, display, serif, italic };
    })
    .catch((error) => {
      fixed = undefined;
      throw error;
    });
  return fixed;
}

/** The words of the card, laid out as `.bxc-card` lays them out (`app/author-card.css`). */
function CardWords({ name, handle, role }: { name: string; handle: string; role: string }) {
  const { lines, size } = cardNameLayout(name);
  const nameSize = size * cqi;
  return (
    <div style={{ display: "flex", position: "relative", width: card.width, height: card.height }}>
      <div
        style={{
          position: "absolute",
          left: 6.55 * cqi,
          top: 6.1 * cqi,
          width: card.width - (6.55 + 5.2 + 1.25) * cqi,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {lines.map((line, index) => (
          <div
            key={index}
            style={{
              display: "flex",
              fontFamily: "CardDisplay",
              fontWeight: 700,
              fontSize: nameSize,
              lineHeight: 0.99,
              letterSpacing: "-0.035em",
              color: "#2f2c2c",
              textShadow: "0.5px 0.9px 0.4px rgba(255,255,255,0.9)",
            }}
          >
            <span>{line}</span>
            {index === lines.length - 1 ? <span style={{ color: "#d84832" }}>.</span> : null}
          </div>
        ))}
        <div style={{ display: "flex", marginTop: 1.65 * cqi, fontFamily: "CardSerif", fontSize: 3.45 * cqi, lineHeight: 1.15, color: "#51515b" }}>{role}</div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 6.55 * cqi,
          bottom: 4.6 * cqi + 1.15 * cqi,
          display: "flex",
          fontFamily: "CardItalic",
          fontStyle: "italic",
          fontSize: 3.25 * cqi,
          lineHeight: 1.13,
          color: "#3a3941",
        }}
      >
        {cardAddress(handle)}
      </div>
    </div>
  );
}

/** The picture as JPEG bytes; the same name, handle and role are drawn once per process. */
export async function cardImage(input: { name: string; handle: string; role: string }, request: Request) {
  return remembered(`author-card:${cardImageTemplate}:${input.handle}\n${input.name}\n${input.role}`, async () => {
    const started = performance.now();
    const loaded = await loadFixed(request);
    const canvas = new Uint8Array(loaded.ground);
    const words = new ImageResponse(<CardWords {...input} />, {
      width: card.width,
      height: card.height,
      fonts: [
        { name: "CardDisplay", data: loaded.display, weight: 700, style: "normal" },
        { name: "CardSerif", data: loaded.serif, weight: 400, style: "normal" },
        { name: "CardItalic", data: loaded.italic, weight: 400, style: "italic" },
      ],
    });
    const layer = PNG.sync.read(Buffer.from(await words.arrayBuffer()));
    paintPicture(canvas, { data: layer.data, width: layer.width, height: layer.height }, card.left, card.top);
    const bytes = new Uint8Array(jpeg.encode({ data: canvas, width: cardWidth, height: cardHeight }, 88).data);
    console.info(`Author card drawn: @${input.handle} ${Math.round(performance.now() - started)} ms`);
    return bytes;
  });
}
