"use client";

import { useEffect } from "react";
import { useMessages } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
import { BoksFlower } from "@/components/boks/reader/boks-flower";

const messages = defineMessages(
  { opening: "Opening this author…", loading: "Loading…" },
  { ru: { opening: "Открываем автора…", loading: "Загрузка…" } }
);

/**
 * What a person sees for a moment on `/a/<handle>` (also `/@<handle>`): the
 * reader is a single stateful feed, so the handle is handed to it rather than
 * rendering a second copy of the reading surface. The page around this is
 * rendered on the server for the link preview (`page.tsx`).
 */
export function OpeningAuthor({ handle: given }: { handle?: string } = {}) {
  const words = useMessages(messages);
  useEffect(() => {
    // A profile alias (`/veroslov`) names its author; `/a/<handle>` names itself.
    const handle = given ?? window.location.pathname.split("/").filter(Boolean).pop() ?? "";
    // A reader's referral (`?s=`, `lib/boks/referral.ts`) goes along to the reader.
    const referral = new URLSearchParams(window.location.search).get("s");
    const next = new URLSearchParams(handle ? { author: handle } : {});
    if (referral) next.set("s", referral);
    window.location.replace(next.toString() ? `/?${next.toString()}` : "/");
  }, [given]);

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
