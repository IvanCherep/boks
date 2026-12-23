"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { readableBoksError } from "@/lib/boks/errors";
import { cabinetCardDesigns, cardDesignNames, cardDesignOf, cardDesigns, neighbourDesign, type CardDesign } from "@/lib/boks/author-card/designs";
import { cardAddress, cardPicksLimit } from "@/lib/boks/author-card/model";
import { BackArrow, CardSheet } from "@/components/boks/author-card/card-page";
import { LazyCardPrint, PrintFilters, type CardPerson } from "@/components/boks/author-card/print";
import { cardWords } from "@/components/boks/author-card/words";
import type { MyCard } from "@/components/boks/author-card/data";
import type { CardEditorWords } from "./card-words";
import { Icon, useLatest } from "./ui";
import "@/app/card-print.css";
import "@/app/author-card.css";
import "@/app/card-designs.css";

/**
 * The визитка's look in the cabinet (Boks-Author-Card v152): a strip of six on
 * "My card", the gallery of all, and the try-on, which is the reader's own
 * page with the author's channels and materials. Only «Выбрать» saves.
 */

/** The words printed on this author's card, as the reader's page prints them. */
export function useCardPerson(data: MyCard | null): CardPerson {
  const language = useUiLanguage();
  const { role } = useMessages(cardWords);
  const handle = data?.handle ?? "";
  const name = data?.name;
  return useMemo(() => ({ name: name ? authorNameIn(language, name) : `@${handle}`, role, address: cardAddress(handle) }), [handle, language, name, role]);
}

function DesignTile({ design, person, selected, w, onOpen }: { design: CardDesign; person: CardPerson; selected: boolean; w: CardEditorWords; onOpen: () => void }) {
  const names = useMessages(cardDesignNames);
  return (
    <button type="button" className="cdd-tile" data-design={design.id} aria-current={selected || undefined} onClick={onOpen}>
      <LazyCardPrint person={person} design={design} />
      <span className="cdd-tile__caption">
        <span className="cdd-tile__name">{names[design.id]}</span>
        {selected ? (
          <span className="cdd-tile__selected">
            <Icon name="check" /> {w.designChosen}
          </span>
        ) : null}
      </span>
    </button>
  );
}

const calm = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");

/** The strip on "My card": swipe, trackpad, mouse drag, arrows and keys all move it. */
export function DesignStrip({ data, person, w, onOpen, onAll }: { data: MyCard; person: CardPerson; w: CardEditorWords; onOpen: (id: string) => void; onAll: () => void }) {
  const selected = cardDesignOf(data.design);
  const list = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const drag = useRef<{ id: number; x: number; left: number; moved: boolean } | null>(null);

  useEffect(() => {
    const strip = list.current;
    if (!strip) return;
    const sync = () => {
      const start = strip.scrollLeft <= 1;
      const end = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 1;
      setEdges((now) => (now.start === start && now.end === end ? now : { start, end }));
    };
    const sizes = new ResizeObserver(sync);
    sizes.observe(strip);
    strip.addEventListener("scroll", sync, { passive: true });
    return () => {
      sizes.disconnect();
      strip.removeEventListener("scroll", sync);
    };
  }, []);

  const move = (direction: 1 | -1) => {
    const strip = list.current;
    if (!strip || strip.children.length < 2) return;
    const step = (strip.children[1] as HTMLElement).offsetLeft - (strip.children[0] as HTMLElement).offsetLeft;
    const visible = Math.max(1, Math.round(strip.clientWidth / step));
    strip.scrollTo({ left: (Math.round(strip.scrollLeft / step) + direction * visible) * step, behavior: calm() });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tile = (event.target as HTMLElement).closest<HTMLElement>(".cdd-tile");
    const strip = list.current;
    if (!tile || !strip) return;
    const to = { ArrowLeft: tile.previousElementSibling, ArrowRight: tile.nextElementSibling, Home: strip.firstElementChild, End: strip.lastElementChild }[event.key];
    if (!(to instanceof HTMLElement)) return;
    event.preventDefault();
    to.focus({ preventScroll: true });
    to.scrollIntoView({ inline: "nearest", block: "nearest", behavior: calm() });
  };

  // A mouse drags the strip only after a deliberate movement; a plain click still opens the card.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || event.ctrlKey || event.metaKey) return;
    drag.current = { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    if (now?.id !== event.pointerId) return;
    const dx = now.x - event.clientX;
    if (!now.moved) {
      if (Math.abs(dx) < 6 || !(event.buttons & 1)) return;
      now.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.classList.add("is-dragging");
    }
    event.currentTarget.scrollLeft = now.left + dx;
  };
  const finish = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.classList.remove("is-dragging");
  };

  return (
    <section className="cde-section cdd-section" aria-labelledby="cde-design">
      <PrintFilters />
      <div className="cde-section__head">
        <h2 id="cde-design">{w.design}</h2>
        <div className="cde-section__tools">
          <button type="button" className="cdd-step" aria-label={w.designPrevious} disabled={edges.start} onClick={() => move(-1)}><Chevron back /></button>
          <button type="button" className="cdd-step" aria-label={w.designNext} disabled={edges.end} onClick={() => move(1)}><Chevron /></button>
          <button type="button" className="cde-add cdd-all" onClick={onAll}>{w.designAll(cardDesigns.length)}</button>
        </div>
      </div>
      <div className="cdd-strip" ref={list} role="group" aria-label={w.design} onKeyDown={onKeyDown}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
        onDragStart={(event) => event.preventDefault()}>
        {cabinetCardDesigns(selected).map((design) => (
          <DesignTile key={design.id} design={design} person={person} selected={design === selected} w={w} onOpen={() => onOpen(design.id)} />
        ))}
      </div>
    </section>
  );
}

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={back ? "m14.5 5-7 7 7 7" : "m9.5 5 7 7-7 7"} />
    </svg>
  );
}

/** Every design, printed with the author's own name. */
export function DesignGallery({ data, person, w, onOpen, onBack }: { data: MyCard; person: CardPerson; w: CardEditorWords; onOpen: (id: string) => void; onBack: () => void }) {
  const selected = cardDesignOf(data.design);
  return (
    <main className="page pe-page cde-page cdd-gallery">
      <PrintFilters />
      <button type="button" className="cdd-gallery__back" onClick={onBack}>
        <Icon name="back" /> {w.title}
      </button>
      <h1>
        {w.designTitle}
        <span className="dot">.</span>
      </h1>
      <div className="cdd-grid">
        {cardDesigns.map((design) => (
          <DesignTile key={design.id} design={design} person={person} selected={design === selected} w={w} onOpen={() => onOpen(design.id)} />
        ))}
      </div>
    </main>
  );
}

/** One design tried on: the reader's page over the cabinet, with the designs turned from its head. */
export function DesignTryOn({ data, id, w, onTurn, onBack, onChoose }: {
  data: MyCard; id: string; w: CardEditorWords;
  onTurn: (id: string) => void;
  onBack: () => void;
  /** Saves the design and leaves; throws when it could not be saved. */
  onChoose: (id: string) => Promise<void>;
}) {
  const names = useMessages(cardDesignNames);
  const dialog = useRef<HTMLDialogElement>(null);
  const design = cardDesignOf(id);
  const chosen = data.design === design.id;
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);

  // The top layer: the cabinet beneath is inert and keeps its place, and focus returns to the tile.
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    node.showModal();
    // The page itself, not its first button, so no ring shows until a key is used.
    node.focus({ preventScroll: true });
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
      node.close();
    };
  }, []);

  const turn = (step: 1 | -1) => {
    if (!saving) onTurn(neighbourDesign(design, step).id);
  };
  const turnRef = useLatest(turn);
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      // A dialog opened over the card (all channels, the address) keeps its own keys.
      if (dialog.current?.querySelector("dialog[open]")) return;
      event.preventDefault();
      turnRef.current(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turnRef]);

  const choose = async () => {
    if (saving) return;
    if (chosen) return onBack();
    setSaving(true);
    setError(null);
    try {
      await onChoose(design.id);
    } catch (problem) {
      setError({ id: design.id, text: readableBoksError(problem, w.designFailed) });
      setSaving(false);
    }
  };

  const card = useMemo(() => ({
    handle: data.handle ?? "",
    name: data.name ?? "",
    photoVersion: null,
    channels: data.channels,
    picks: data.materials.filter((item) => item.onCard).slice(0, cardPicksLimit),
    materials: data.materials.length,
    design: data.design,
  }), [data]);

  return createPortal(
    <dialog className="cdd-try" ref={dialog} tabIndex={-1} aria-label={names[design.id]} onCancel={(event) => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onBack();
    }}>
      <PrintFilters />
      <CardSheet card={card} design={design} trying={{ onSwipe: turn, onReady: setReady, label: names[design.id], live: data.status === "published" }} bar={(
        <header className="bxc-bar cdd-bar">
          <button type="button" className="bxc-back" onClick={onBack}>
            <BackArrow />
            <span>{w.back}</span>
          </button>
          <div className="cdd-switch">
            <button type="button" className="cdd-switch__step" aria-label={w.designPreviousOne} onClick={() => turn(-1)}><Chevron back /></button>
            <p aria-live="polite">
              <strong>{names[design.id]}</strong>
              <span>{w.designCount(cardDesigns.indexOf(design) + 1, cardDesigns.length)}</span>
            </p>
            <button type="button" className="cdd-switch__step" aria-label={w.designNextOne} onClick={() => turn(1)}><Chevron /></button>
          </div>
          <button type="button" className="cdd-choose" data-chosen={chosen || undefined} disabled={saving || (!ready && !chosen)} onClick={() => void choose()}>
            {chosen ? <Icon name="check" /> : null}
            {saving ? w.saving : chosen ? w.designChosen : w.designChoose}
          </button>
        </header>
      )} />
      {error?.id === design.id ? <p className="cdd-error" role="alert">{error.text}</p> : null}
    </dialog>,
    document.body
  );
}
