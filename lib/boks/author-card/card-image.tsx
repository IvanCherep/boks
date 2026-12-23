import { ImageResponse } from "next/og";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { asset, remembered } from "@/app/b/[id]/curtain-render";
import { cardHeight, cardWidth, paintPicture } from "@/lib/boks/author-books/card-raster";
import { cardDesignOf, type CardDesign } from "./designs";
import { cardAddress, cardImageTemplate } from "./model";
import { printLayout } from "./print-type";

/**
 * A визитка's link picture, 1200x630 JPEG: the card on its dark stage, with
 * the author's name printed on it, so a link to the card previews as the card
 * (the user, 2026-12-16).
 *
 * Cheap by design, like the book card (`author-books/card-render.tsx`): the
 * stage and the card without its words are one fixed picture per design
 * (`public/share/card/<design>.jpg`, see `public/share/README.md`), the last
 * few kept decoded; the image renderer draws only the words, on a transparent
 * layer the size of the card, where `print-type.ts` puts them on the page; one
 * picture per name and design, kept in memory (`remembered`).
 */

const assets = {
  display: "/share/fonts/source-serif-4-display-700.ttf",
  serif: "/share/fonts/source-serif-4-400.ttf",
  italic: "/share/fonts/source-serif-4-italic.ttf",
} as const;

/** Where the card lies on every ground (`scripts/images/card-grounds.mjs`); 1cqi = 8.6 px. */
const card = { left: 170, top: 70, width: 860, height: 490 } as const;
const cqi = card.width / 100;

type Fonts = { display: ArrayBuffer; serif: ArrayBuffer; italic: ArrayBuffer };
let fonts: Promise<Fonts> | undefined;

function loadFonts(request: Request) {
  fonts ??= Promise.all([asset(assets.display, request), asset(assets.serif, request), asset(assets.italic, request)])
    .then(([display, serif, italic]) => ({ display, serif, italic }))
    .catch((error) => {
      fonts = undefined;
      throw error;
    });
  return fonts;
}

/** Decoded grounds, 3 MB each: the last three asked for. */
const grounds = new Map<string, Promise<Uint8Array>>();

function loadGround(design: CardDesign, request: Request) {
  const known = grounds.get(design.id);
  grounds.delete(design.id);
  const ground = known ?? asset(`/share/card/${design.id}.jpg`, request).then((bytes) => {
    const decoded = jpeg.decode(new Uint8Array(bytes), { useTArray: true, formatAsRGBA: true });
    if (decoded.width !== cardWidth || decoded.height !== cardHeight) throw new Error("Card ground has the wrong size");
    return decoded.data;
  });
  grounds.set(design.id, ground);
  ground.catch(() => { if (grounds.get(design.id) === ground) grounds.delete(design.id); });
  if (grounds.size > 3) grounds.delete(grounds.keys().next().value!);
  return ground;
}

/** The words of the card, where `app/card-print.css` puts them. */
function CardWords({ name, handle, role, design }: { name: string; handle: string; role: string; design: CardDesign }) {
  const layout = printLayout(design, { name, address: cardAddress(handle) });
  const size = layout.size * cqi;
  const leading = design.id === "classic" ? 0.985 : 1.01;
  const light = (index: number) => layout.italic && index === 0;
  const height = layout.lines.reduce((sum, _, index) => sum + size * leading * (light(index) ? 0.8 : 1), 0)
    + (layout.role.gap + layout.role.size * 1.14) * cqi;
  const align = layout.align === "center" ? "center" : "flex-start";
  return (
    <div style={{ display: "flex", position: "relative", width: card.width, height: card.height }}>
      <div
        style={{
          position: "absolute",
          left: layout.left * cqi,
          top: layout.centre * cqi - height / 2,
          width: layout.width * cqi,
          display: "flex",
          flexDirection: "column",
          alignItems: align,
        }}
      >
        {layout.lines.map((line, index) => (
          <div
            key={index}
            style={{
              display: "flex",
              whiteSpace: "pre",
              color: design.ink,
              lineHeight: leading,
              ...(light(index)
                ? { fontFamily: "CardItalic", fontStyle: "italic", fontWeight: 400, fontSize: size * 0.8, letterSpacing: "-0.018em" }
                : { fontFamily: "CardDisplay", fontWeight: 700, fontSize: size, letterSpacing: "-0.03em" }),
              ...(design.id === "classic" ? { textShadow: "0.5px 0.9px 0.4px rgba(255,255,255,0.9)" } : {}),
            }}
          >
            <span>{line}</span>
            {index === layout.lines.length - 1 ? <span style={{ color: "#d84832" }}>.</span> : null}
          </div>
        ))}
        <div
          style={{
            display: "flex",
            marginTop: layout.role.gap * cqi,
            fontSize: layout.role.size * cqi,
            lineHeight: 1.14,
            letterSpacing: `${layout.role.tracking}em`,
            color: layout.role.ink,
            ...(layout.role.italic ? { fontFamily: "CardItalic", fontStyle: "italic" } : { fontFamily: "CardSerif" }),
          }}
        >
          {role}
        </div>
      </div>
      {layout.address ? (
        <div
          style={{
            position: "absolute",
            left: layout.address.left * cqi,
            top: (layout.address.centre - layout.address.size * 0.56) * cqi,
            width: layout.address.width * cqi,
            display: "flex",
            justifyContent: align,
            whiteSpace: "pre",
            fontFamily: "CardItalic",
            fontStyle: "italic",
            fontSize: layout.address.size * cqi,
            lineHeight: 1.12,
            color: layout.address.ink,
          }}
        >
          {layout.address.text}
        </div>
      ) : null}
    </div>
  );
}

/** The picture as JPEG bytes; the same name, handle, role and design are drawn once per process. */
export async function cardImage(input: { name: string; handle: string; role: string; design: string }, request: Request) {
  const design = cardDesignOf(input.design);
  return remembered(`author-card:${cardImageTemplate}:${design.id}:${input.handle}\n${input.name}\n${input.role}`, async () => {
    const started = performance.now();
    const [loaded, ground] = await Promise.all([loadFonts(request), loadGround(design, request)]);
    const canvas = new Uint8Array(ground);
    const words = new ImageResponse(<CardWords {...input} design={design} />, {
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
    console.info(`Author card drawn: @${input.handle} ${design.id} ${Math.round(performance.now() - started)} ms`);
    return bytes;
  });
}
