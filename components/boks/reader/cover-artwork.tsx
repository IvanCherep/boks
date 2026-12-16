"use client";

import { useEffect, useRef, useState } from "react";
import { getBokCoverAnimation } from "./bok-artwork";

/** Motion belongs to the visible cover, never to thumbnails or a reading format. */
export function CoverArtwork({ bokId, artwork, active, later = false }: {
  bokId: string;
  artwork: string;
  active: boolean;
  /** Drawn under another page (the home page): fetched once that page has loaded, not before its own pictures. */
  later?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const animation = getBokCoverAnimation(bokId);
  const [waited, setWaited] = useState(!later);
  useEffect(() => {
    if (!later || waited) return;
    let idle = 0;
    let timer = 0;
    const go = () => {
      // Safari has no requestIdleCallback.
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(() => setWaited(true), { timeout: 4000 });
      else timer = window.setTimeout(() => setWaited(true), 1500);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      window.removeEventListener("load", go);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, [later, waited]);
  useEffect(() => {
    const video = ref.current;
    if (!video || !animation) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let failed = false;
    const update = () => {
      if (active && visible && !document.hidden && !motion.matches && !failed) {
        // With reduced motion or an unshown cover even the video request is omitted.
        if (!video.getAttribute("src")) video.src = animation;
        void video.play().catch(() => { /* Autoplay denial leaves the still cover. */ });
      } else {
        video.pause();
        if (motion.matches) video.dataset.ready = "false";
      }
    };
    const playing = () => { video.dataset.ready = "true"; };
    const error = () => { failed = true; video.dataset.ready = "false"; video.pause(); };
    // A zero threshold can stay intersecting when Read leaves the cover exactly
    // against the viewport edge, so cross a positive threshold before that edge.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .01;
      update();
    }, { threshold: .01 });
    observer.observe(video);
    video.addEventListener("playing", playing);
    video.addEventListener("error", error);
    document.addEventListener("visibilitychange", update);
    motion.addEventListener("change", update);
    return () => {
      observer.disconnect();
      video.pause();
      video.removeEventListener("playing", playing);
      video.removeEventListener("error", error);
      document.removeEventListener("visibilitychange", update);
      motion.removeEventListener("change", update);
    };
  }, [active, animation]);
  return <>
    {(waited || !later) && <img className="reader-cover__art" src={artwork} alt="" draggable={false} />}
    {animation && <video ref={ref} className="reader-cover__art reader-cover__motion" muted loop playsInline preload="none" aria-hidden="true" />}
  </>;
}
