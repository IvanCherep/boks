"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthorName } from "@/components/boks/author-name";
import { ReaderBookIcon, ReaderCloseIcon, ReaderPlayIcon } from "@/components/boks/reader/reader-icons";
import type { SeriesPiece } from "@/components/boks/series/series-catalogue";
import { coverVariant } from "@/lib/boks/cover-variant";
import { clockLabel } from "./home-data";
import { useHomeWords } from "./home-words";

/** How a Series piece is opened: the Series itself, or its text. */
export type OpenMode = "listen" | "read";

/** What the choice shows of a piece. */
export type ChoiceWork = Pick<SeriesPiece, "title" | "author" | "cover" | "coverFocus" | "durationSeconds">;

type Choice = { work: ChoiceWork; trigger: HTMLElement | null; onChoose: (mode: OpenMode) => void };

/**
 * The listen-or-read choice, for every page with Series cards (the home pages,
 * an author's page): `ask` from the card, draw `dialog` once. Closing it
 * without a choice gives focus back to the card.
 */
export function useWorkChoice() {
  const [choice, setChoice] = useState<Choice | null>(null);
  const ask = useCallback((work: ChoiceWork, trigger: HTMLElement | null, onChoose: Choice["onChoose"]) => setChoice({ work, trigger, onChoose }), []);
  const dismiss = useCallback(() => setChoice(null), []);
  const dialog = choice && (
    <WorkChoice
      work={choice.work}
      onClose={() => {
        setChoice(null);
        if (choice.trigger?.isConnected) choice.trigger.focus({ preventScroll: true });
      }}
      onChoose={(mode) => {
        setChoice(null);
        choice.onChoose(mode);
      }}
    />
  );
  return { ask, dismiss, dialog, open: choice !== null };
}

/**
 * A centred panel on a computer, a sheet from the bottom on a phone. Esc, the
 * close button and a tap outside close it; focus stays inside while it is open.
 */
function WorkChoice({ work, onClose, onChoose }: { work: ChoiceWork; onClose: () => void; onChoose: (mode: OpenMode) => void }) {
  const words = useHomeWords();
  const authorName = useAuthorName();
  const dialog = useRef<HTMLDialogElement>(null);
  const length = clockLabel(work.durationSeconds);
  // Closed before it goes: while a modal dialog is open nothing behind it takes focus.
  const close = () => { dialog.current?.close(); onClose(); };
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="bx-choice"
      aria-labelledby="bx-choice-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <div className="bx-choice__panel">
        <header className="bx-choice__heading">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="bx-choice__cover" src={coverVariant(work.cover, "t")} alt="" draggable={false} style={{ objectPosition: work.coverFocus || undefined }} />
          <div>
            <h2 id="bx-choice-title">{work.title}</h2>
            <p>{authorName(work.author)}</p>
          </div>
          <button type="button" className="bx-icon-button bx-choice__close" aria-label={words.close} onClick={close} autoFocus><ReaderCloseIcon size={20} /></button>
        </header>
        <div className="bx-choice__actions">
          <button type="button" className="bx-choice__action bx-choice__action--listen" onClick={() => onChoose("listen")}>
            <ReaderPlayIcon size={21} /><span>{words.listen}</span>{length && <time>{length}</time>}
          </button>
          <button type="button" className="bx-choice__action bx-choice__action--read" onClick={() => onChoose("read")}>
            <ReaderBookIcon size={21} /><span>{words.read}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
