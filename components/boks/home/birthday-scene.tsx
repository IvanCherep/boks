"use client";

import { useEffect, useState } from "react";
import type React from "react";
import { preload } from "react-dom";
import { useAuthorName } from "@/components/boks/author-name";
import { useMessages } from "@/components/boks/ui-language";
import { authorPath } from "@/lib/boks/reader-address";
import { defineMessages } from "@/lib/i18n/messages";
import { birthday, birthdayWorks, isBirthday, untilBirthdayChange } from "./birthday";
import { inPageClick } from "./home-cards";

const words = defineMessages({
  day: "22 December",
  greeting: "Happy birthday!",
  readBy: "Read by the author",
}, { ru: {
  day: "22 декабря",
  greeting: "С днём рождения!",
  readBy: "Читает автор",
} });

const art = "/home/vodennikov/";

/** Whether the day is on: checked when it begins or ends, and when the reader comes back to the tab. */
export function useBirthdayOn() {
  const [on, setOn] = useState(() => isBirthday(Date.now()));
  useEffect(() => {
    let timer = 0;
    const check = () => {
      window.clearTimeout(timer);
      const now = Date.now();
      setOn(isBirthday(now));
      const wait = untilBirthdayChange(now);
      // A laptop's timers stand still while it sleeps: look at the clock at least hourly.
      if (wait !== null) timer = window.setTimeout(check, Math.min(wait + 50, 3_600_000));
    };
    timer = window.setTimeout(check, 0);
    const back = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", back);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
  }, []);
  return on;
}

/**
 * The night sky over the top of the home page: the author's portrait and the
 * wooden goose on threads, the greeting, and the four works on its lower edge.
 * `brand` is the page's own wordmark and theme button, which on a phone hang
 * in the same sky. Without `children` the covers' places are held while the
 * shelf is on its way, so nothing below jumps.
 */
export function BirthdayScene({ id, brand, onOpenAuthor, children }: {
  id?: string;
  brand: React.ReactNode;
  onOpenAuthor: (handle: string, name?: string) => void;
  children?: React.ReactNode;
}) {
  const text = useMessages(words);
  const authorName = useAuthorName();
  for (const script of ["cyrillic", "latin"]) {
    preload(`${art}marck-script-${script}-400-normal.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  return (
    <section className="bx-birthday" id={id} aria-labelledby="bx-birthday-title">
      <div className="bx-birthday__head">
        <div className="bx-birthday__sky" aria-hidden="true"><span className="bx-birthday__cloud" /></div>
        {brand}
        <a className="bx-birthday__sign" href={authorPath(birthday.handle)} onClick={(event) => inPageClick(event, () => onOpenAuthor(birthday.handle, birthday.name))}>
          <span className="bx-birthday__photo">
            <i aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${art}portrait-400.webp`} srcSet={`${art}portrait-400.webp 400w, ${art}portrait.webp 640w`} sizes="(min-width: 1024px) 176px, 25vw" width={160} height={160} alt="" fetchPriority="high" />
          </span>
          <div className="bx-birthday__type">
            <span className="bx-birthday__date"><time dateTime={birthday.day}>{text.day}</time><span>{text.readBy}</span></span>
            <h2 id="bx-birthday-title">{authorName(birthday.name)}</h2>
          </div>
        </a>
        <p className="bx-birthday__script">
          <span>{text.greeting}</span>
          <svg viewBox="0 0 42 36" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M23 32C17 27 2 14 4 7 6 0 14 3 20 14 22 3 34-2 37 5 41 12 31 23 20 33" /></svg>
        </p>
        <div className="bx-birthday__flight" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${art}goose-star-720.webp`} srcSet={`${art}goose-star-720.webp 720w, ${art}goose-star.webp 1611w`} sizes="(min-width: 1024px) 30vw, 36vw" width={1611} height={976} alt="" fetchPriority="high" />
          <i /><i /><i /><i />
        </div>
      </div>
      <div className="bx-birthday__works">
        {children ?? birthdayWorks.map((work) => <div className="bx-work" key={work.storyId} aria-hidden="true"><div className="bx-poster" /></div>)}
      </div>
    </section>
  );
}
