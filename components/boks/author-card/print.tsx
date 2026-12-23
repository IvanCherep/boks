"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { designPictures, type CardDesign } from "@/lib/boks/author-card/designs";
import { printLayout } from "@/lib/boks/author-card/print-type";

/**
 * A визитка as printed (design: Boks-Author-Card v152): the artwork, the name
 * with its red full stop, the role and the address. One drawing everywhere:
 * the public page, the cabinet's strip and gallery, the try-on. The words are
 * live type laid out by `print-type.ts`, the same on the server and here, so
 * the card is whole on first paint. Styles: `app/card-print.css`.
 */

export type CardPerson = { name: string; role: string; address: string };

const cqi = (value: number) => `${value}cqi`;

/** `small`: the thumbnail pictures (strip, gallery, and a card still loading). */
export function CardPrint({ person, design, small = false, heading = false, glintRef, sealRef }: {
  person: CardPerson; design: CardDesign; small?: boolean; heading?: boolean;
  glintRef?: RefObject<HTMLSpanElement | null>; sealRef?: RefObject<SVGPathElement | null>;
}) {
  const { name, role, address } = person;
  const layout = useMemo(() => printLayout(design, { name, address }), [design, name, address]);
  const Name = heading ? "h1" : "span";
  const style = {
    "--scene": `url("${designPictures(design, small)[0]}")`,
    "--stock": design.stock,
    "--ink-color": design.ink,
    "--left": `${layout.left}%`,
    "--area": `${layout.width}%`,
    "--base": cqi(layout.centre),
    "--align": layout.align,
    "--title": cqi(layout.size),
    "--role": cqi(layout.role.size),
    "--role-gap": cqi(layout.role.gap),
    "--role-ink": layout.role.ink,
    "--role-style": layout.role.italic ? "italic" : "normal",
    "--role-track": `${layout.role.tracking}em`,
    ...(layout.address
      ? {
          "--url": cqi(layout.address.size),
          "--start": `${layout.address.left}%`,
          "--url-area": `${layout.address.width}%`,
          "--foot": cqi(layout.address.centre),
          "--url-ink": layout.address.ink,
        }
      : {}),
  } as CSSProperties;
  return (
    <div className="bxp" data-art={design.id} data-preview={small || undefined} data-italic={layout.italic || undefined} style={style}>
      <div className="bxp-impression">
        {glintRef ? <span className="bxp-glint" ref={glintRef} aria-hidden="true" /> : null}
        <div className="bxp-identity">
          <Name className="bxp-name" aria-label={heading ? name : undefined}>
            {layout.lines.map((line, index) => (
              <span key={index}>
                {line}
                {index === layout.lines.length - 1 ? <span className="bxp-period" aria-hidden="true">.</span> : null}
              </span>
            ))}
          </Name>
          <p className="bxp-role">{role}</p>
        </div>
        {layout.address ? <p className="bxp-address">{layout.address.text}</p> : null}
      </div>
      {design.id === "classic" ? (
        <span className="bxp-stamp" aria-hidden="true">
          <svg viewBox="-8 -8 240 240">
            <circle cx="112" cy="112" r="111" fill="url(#bxp-vermilion)" filter="url(#bxp-impression)" />
            <g filter="url(#bxp-emboss)" fill="url(#bxp-yellow)">
              <path transform="translate(0 224) scale(.1 -.1)" d={sealPath} />
            </g>
            {sealRef ? <path className="bxp-seal" ref={sealRef} fill="#fffae2" transform="translate(0 224) scale(.1 -.1)" d={sealPath} /> : null}
          </svg>
        </span>
      ) : null}
    </div>
  );
}

/** A card drawn once it comes near the screen: the strip and the gallery hold many. */
export function LazyCardPrint({ person, design }: { person: CardPerson; design: CardDesign }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = frame.current;
    if (!node || near) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true);
    }, { rootMargin: "120px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);
  return (
    <span className="bxp-frame" ref={frame} style={{ backgroundColor: design.stock }} aria-hidden="true">
      {near ? <CardPrint person={person} design={design} small /> : null}
    </span>
  );
}

/** The boks "b." of the classic card's seal. */
const sealPath =
  "M895 1769 c-156 -52 -168 -59 -180 -96 -6 -21 -3 -23 28 -23 56 0 96 -19 104 -48 6 -25 -23 -131 -182 -667 -64 -216 -71 -284 -36 -353 28 -55 70 -82 145 -95 146 -25 327 46 465 181 95 94 142 162 182 267 36 92 48 205 30 273 -16 59 -72 119 -124 133 -99 26 -229 -28 -358 -149 -47 -44 -79 -68 -76 -57 3 11 36 119 73 240 36 121 79 264 96 318 23 77 27 101 17 113 -6 8 -17 14 -23 14 -6 0 -78 -23 -161 -51z m324 -563 c76 -40 68 -195 -20 -374 -98 -200 -283 -316 -378 -236 -29 24 -31 30 -31 93 0 63 9 110 47 241 13 47 28 68 108 147 125 126 206 164 274 129z M1509 695 c-28 -15 -59 -70 -59 -105 0 -33 26 -75 55 -88 63 -29 128 -4 161 60 34 66 -17 148 -90 148 -23 -1 -53 -7 -67 -15z";

/** The gradients and filters the classic card is pressed with; once per page. */
export function PrintFilters() {
  return (
    <svg className="bxp-filters" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="bxp-letterpress" x="-3%" y="-8%" width="106%" height="118%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation=".39" result="soft"/>
        <feOffset in="soft" dx=".18" dy=".4" result="lower"/>
        <feOffset in="soft" dx="-.12" dy="-.22" result="upper"/>
        <feComposite in="SourceAlpha" in2="lower" operator="out" result="inside"/>
        <feComposite in="lower" in2="SourceAlpha" operator="out" result="lip"/>
        <feFlood floodColor="#ffffff" floodOpacity=".58"/>
        <feComposite in2="lip" operator="in" result="light"/>
        <feFlood floodColor="#11131a" floodOpacity=".3"/>
        <feComposite in2="inside" operator="in" result="bite"/>
        <feComposite in="SourceAlpha" in2="upper" operator="out" result="lowerEdge"/>
        <feFlood floodColor="#b0acb4" floodOpacity=".065"/>
        <feComposite in2="lowerEdge" operator="in" result="glint"/>
        <feMerge><feMergeNode in="light"/><feMergeNode in="SourceGraphic"/><feMergeNode in="bite"/><feMergeNode in="glint"/></feMerge>
        </filter>
        <linearGradient id="bxp-vermilion" x1="0" y1="0" x2=".6" y2="1">
        <stop stopColor="#dc4224"/>
        <stop offset=".54" stopColor="#e34727"/>
        <stop offset="1" stopColor="#e94d29"/>
        </linearGradient>
        <linearGradient id="bxp-yellow" x1=".35" y1="0" x2=".65" y2="1">
        <stop stopColor="#ffe932"/>
        <stop offset=".63" stopColor="#fae125"/>
        <stop offset="1" stopColor="#f9d923"/>
        </linearGradient>
        <filter id="bxp-impression" filterUnits="userSpaceOnUse" x="-8" y="-8" width="240" height="240" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.85" result="soft"/>
        <feOffset in="soft" dx="1.8" dy="3" result="low"/>
        <feOffset in="soft" dx="-1.35" dy="-2.15" result="high"/>
        <feComposite in="high" in2="low" operator="out" result="top"/>
        <feComposite in="low" in2="high" operator="out" result="bottom"/>
        <feFlood floodColor="#664121" floodOpacity=".43"/>
        <feComposite in2="top" operator="in" result="paperShade"/>
        <feFlood floodColor="#fffef9"/>
        <feComposite in2="bottom" operator="in" result="paperLight"/>
        <feGaussianBlur in="SourceAlpha" stdDeviation="3.6"/>
        <feOffset dx="2.35" dy="3.95"/>
        <feComposite in="SourceAlpha" operator="out" result="wall"/>
        <feFlood floodColor="#712006" floodOpacity=".57"/>
        <feComposite in2="wall" operator="in" result="edgeShade"/>
        <feFlood floodColor="#ffb36e" floodOpacity=".54"/>
        <feComposite in2="bottom" operator="in"/>
        <feComposite in2="SourceAlpha" operator="in" result="edgeLight"/>
        <feMerge>
        <feMergeNode in="paperShade"/><feMergeNode in="paperLight"/>
        <feMergeNode in="SourceGraphic"/><feMergeNode in="edgeShade"/><feMergeNode in="edgeLight"/>
        </feMerge>
        </filter>
        <filter id="bxp-emboss" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation="2.4"/>
        <feOffset dx="1.7" dy="3.15"/>
        <feComposite in2="SourceAlpha" operator="out" result="cast"/>
        <feFlood floodColor="#7e220b" floodOpacity=".68"/>
        <feComposite in2="cast" operator="in" result="shadow"/>
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.25" result="soft"/>
        <feOffset in="soft" dx="1.4" dy="2.25" result="lower"/>
        <feOffset in="soft" dx="-1.45" dy="-2.3" result="upper"/>
        <feComposite in="SourceAlpha" in2="lower" operator="out" result="lit"/>
        <feComposite in="SourceAlpha" in2="upper" operator="out" result="shaded"/>
        <feFlood floodColor="#fff9ba" floodOpacity=".85"/>
        <feComposite in2="lit" operator="in" result="light"/>
        <feFlood floodColor="#be6408" floodOpacity=".57"/>
        <feComposite in2="shaded" operator="in" result="shade"/>
        <feMerge>
        <feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/>
        <feMergeNode in="light"/><feMergeNode in="shade"/>
        </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
