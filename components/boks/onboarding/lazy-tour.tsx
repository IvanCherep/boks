"use client";

import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ComponentProps } from "react";
import type { IntroductionTour as Tour } from "./tour/introduction-tour";
import type { WelcomeMail as Mail, WelcomeProfile as Profile } from "./tour/voice-join";

/**
 * The introduction, its sign-up and its first-profile screens, loaded when
 * somebody opens them: their scripts and styles are not on every reader's page.
 */
const load = () => import("./tour");

/** Called on the first touch of an invitation, so the tap that follows finds it here. */
export function prepareTour() {
  void load().catch(() => undefined);
}

const LazyTour = lazy(() => load().then((tour) => ({ default: tour.IntroductionTour })));
const LazyMail = lazy(() => load().then((tour) => ({ default: tour.WelcomeMail })));
const LazyProfile = lazy(() => load().then((tour) => ({ default: tour.WelcomeProfile })));

/** The night the scenes open on, at once: the tap has an answer on a slow line too. */
const arriving = <div className="tour-arriving" aria-busy="true"><span /></div>;

const noChanges = () => () => undefined;

export function IntroductionTour(props: ComponentProps<typeof Tour>) {
  // Read while rendering: the page underneath turns inert with this commit and loses its focus.
  const [opener] = useState(() => typeof document === "undefined" ? null : document.activeElement as HTMLElement | null);
  // `/start` is drawn on the server: its night stands over the page from the
  // first paint, and the scenes, a modal dialog, take its place in the browser.
  const inBrowser = useSyncExternalStore(noChanges, () => true, () => false);
  useEffect(() => () => {
    // After the closing commit, when the page can take focus again.
    window.setTimeout(() => {
      if (opener?.isConnected && document.activeElement === document.body) opener.focus({ preventScroll: true });
    }, 0);
  }, [opener]);
  if (!inBrowser) return arriving;
  return <Suspense fallback={arriving}><LazyTour {...props} /></Suspense>;
}

export function WelcomeMail(props: ComponentProps<typeof Mail>) {
  return <Suspense fallback={arriving}><LazyMail {...props} /></Suspense>;
}

export function WelcomeProfile(props: ComponentProps<typeof Profile>) {
  return <Suspense fallback={arriving}><LazyProfile {...props} /></Suspense>;
}
