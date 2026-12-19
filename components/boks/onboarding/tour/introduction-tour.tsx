"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { ReaderVoices } from "./reader-voices";
import { voices } from "./voice-copy";

type Finish = (register: boolean, completed: boolean) => void;

/**
 * The introduction over the page it was opened from (docs/onboarding.md): a
 * modal dialog, so the reader underneath is out of reach and keeps its place.
 *
 * It has a history entry of its own: Back on a phone closes it, as a page
 * would, instead of leaving boks. Every way out steps off that entry first,
 * so whatever opens next pushes its address from the page below.
 */
export function IntroductionTour({ language, signedIn, onFinish }: {
  language: UiLanguage;
  signedIn: boolean;
  onFinish: Finish;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const finish = useRef(onFinish);
  useEffect(() => { finish.current = onFinish; });
  /** How it is being left: what the buttons said, or nothing for the browser's Back. */
  const leaving = useRef<Parameters<Finish> | null>(null);

  // Before the first paint, so the page underneath never flashes through.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector("main")?.focus({ preventScroll: true });
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!window.history.state?.boksTour) window.history.pushState({ ...window.history.state, boksTour: true }, "");
    const onPopState = (event: PopStateEvent) => {
      // Not a move between pages: the reader's own listener must not hear it.
      event.stopImmediatePropagation();
      finish.current(...(leaving.current ?? [false, false]));
    };
    window.addEventListener("popstate", onPopState, true);
    return () => window.removeEventListener("popstate", onPopState, true);
  }, []);

  const leave: Finish = (register, completed) => {
    if (leaving.current) return;
    leaving.current = [register, completed];
    if (window.history.state?.boksTour) window.history.back();
    else onFinish(register, completed);
  };

  return (
    <dialog className="bv-dialog" ref={dialog} aria-label={voices[language].intro}
      onCancel={(event) => { event.preventDefault(); leave(false, false); }}
      onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()} onTouchEnd={(event) => event.stopPropagation()}>
      <ReaderVoices language={language} signedIn={signedIn} onFinish={leave} />
    </dialog>
  );
}
