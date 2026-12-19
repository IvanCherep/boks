import type { ReactNode } from "react";
import type { AftertasteTag } from "@/lib/boks/contracts";

/**
 * The four answers to "What stayed with you?", drawn once (design kit v130).
 * The text's ending, the cinema's and the immersive poem's all come through
 * `ReadingFinale`, and anything else that shows a reaction takes it from here.
 */
const drawings: Record<AftertasteTag, ReactNode> = {
  smiled: <>
    <path d="M7.3 17.2C10 26.1 14.3 30.2 21 30.2 27.2 30.2 32.4 26.8 36.8 20.4L38 21.2C34.8 28.6 27.6 35.1 19.5 35.1 11.4 35.1 6.3 27.8 5.9 17.5Z"/>
    <circle cx="38.7" cy="15.8" r="3.3"/>
  </>,
  moved: <>
    <path d="M22 39.5C17.5 32.9 7.3 25.8 7.3 17.8 7.3 12.4 11.2 8.9 16.1 8.9 20.8 8.9 24.2 12.6 24.6 18 27.1 12.5 31.3 8 36.1 8 40.1 8 42.4 10.9 42.4 14.7 42.4 20.9 36.3 27.1 31.1 30.7L30.1 29.5C34.2 25.2 37.3 20.1 37.3 15.6 37.3 12.9 36 11.5 33.9 11.5 30 11.5 26.5 17.1 24.2 23.5L22.6 23.6C22.5 17.1 19.7 12.4 16.1 12.4 13.6 12.4 12.3 14.3 12.3 17.3 12.3 23.4 19.2 30.8 23.2 38.6Z"/>
    <circle cx="26.8" cy="33.3" r="3.2"/>
  </>,
  surprised: <>
    <path d="M20.5 29.3C21.6 23.1 23.5 13.1 24.7 9.8 25.6 7.3 27.2 6 29.5 6 31.2 6 32.2 7.2 31.5 9.4 30.3 13.2 25.9 22.7 22.6 29.3Z"/>
    <circle cx="20" cy="36.8" r="3.5"/>
  </>,
  pondering: <>
    <path d="M20.3 29.2C20.8 24.7 23.1 21.8 26.6 18.8 29 16.7 30.3 14.5 30.3 12.2 30.3 9.5 28.6 8 25.7 8 23.8 8 22 8.8 20.9 10.1L20 13.8C19.5 15.4 18.2 16.4 16.4 16.4 14.9 16.4 13.8 15.7 13.5 14.3 14.5 9 20.5 6 26.4 6 32.6 6 36 8.9 36 13 36 16.6 33.6 19.3 29.8 21.4 26 23.5 23.5 25.3 22.4 29.2Z"/>
    <circle cx="20" cy="36.8" r="3.5"/>
  </>
};

export function AftertasteIcon({ tag }: { tag: AftertasteTag }) {
  return <svg className="aftertaste-icon" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">{drawings[tag]}</svg>;
}
