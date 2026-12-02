"use client";

import { useEffect } from "react";
import { useMessages } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
import { BoksFlower } from "@/components/boks/reader/boks-flower";

const messages = defineMessages(
  { opening: "Opening this reader's page…", loading: "Loading…" },
  { ru: { opening: "Открываем страницу читателя…", loading: "Загрузка…" } }
);

/** The moment between `/r/<handle>` and the reader opening the page over its feed. */
export function OpeningReader() {
  const words = useMessages(messages);
  useEffect(() => {
    const handle = window.location.pathname.split("/").filter(Boolean).pop() ?? "";
    // The hash goes along: a sign-in link may carry the session there.
    const next = new URLSearchParams(handle ? { reader: decodeURIComponent(handle) } : {});
    const referral = new URLSearchParams(window.location.search).get("s");
    if (referral) next.set("s", referral);
    window.location.replace(`${next.toString() ? `/?${next.toString()}` : "/"}${window.location.hash}`);
  }, []);

  return (
    <main className="reader-v44 reader-system-page reader-system-page--loading">
      <article className="reader-system-page__body">
        <header className="reader-system-page__header"><a href="/">boks</a></header>
        <div className="reader-system-art reader-system-art--loading" aria-hidden="true"><span>b</span><BoksFlower /></div>
        <h1 className="reader-system-title">{words.opening}</h1>
        <p className="reader-system-status" role="status">{words.loading}</p>
      </article>
    </main>
  );
}
