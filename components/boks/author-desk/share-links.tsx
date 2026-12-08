"use client";

import { useCallback, useEffect, useState } from "react";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { bokShareUrl } from "@/lib/boks/share-link";
import { loadMyAgreement } from "@/components/boks/author-spaces/data";
import { loadShareLinks, shareLinkDays, submitShareLink, WorkshopError, type ShareLinkSeries } from "@/lib/boks/author-desk/server";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
import { intlLocale } from "@/lib/i18n/locale";
import type { UiLanguage } from "@/lib/i18n/ui-language";

/*
 * «Поделились выпуском?» (`docs/workshop-server.md`, "Links to the author's
 * posts"). The author contract asks the author to post a link to each
 * published Series in an open social account within 30 days and to send the
 * team the link to that post through the cabinet: this is that channel.
 *
 * Only a contract asks for it (any tariff, «Сотрудничество» included). Our
 * authors with no contract at all (friends, special projects) are asked to
 * share too, but with no date and no «условие тарифа»: they owe us nothing.
 */

const words = defineMessages(
  {
    markerSent: "post link with the editors ✓",
    markerBy: (date: string) => `waiting for the post link by ${date}`,
    markerWaiting: "waiting for the post link",
    failed: "That didn’t work. Try again.",
    title: "Shared the Series?",
    dutyBefore: "Tell people about the Series in your public social media account and send us the link to the post",
    dutyBy: " by ",
    dutyAfter: ". That way the editors see the plan’s condition is met.",
    free: "Tell people about the Series on your social media so your readers find it. If you shared it, send us the link to the post: that way we see where readers come from.",
    seriesLink: "Link to the Series for your post",
    postLink: "Link to your post",
    placeholder: "https://…",
    sending: "Sending…",
    send: "Send to the editors",
    sent: "Done, the editors have the link.",
    dutyNote: "The post must be in a public account that anyone can see without following. Private groups, direct messages and stories don’t count.",
    sentOn: (date: string) => `sent ${date}`,
  },
  {
    ru: {
      markerSent: "ссылка на пост у редакции ✓",
      markerBy: (date: string) => `ждём ссылку на пост до ${date}`,
      markerWaiting: "ждём ссылку на пост",
      failed: "Не получилось. Попробуйте ещё раз.",
      title: "Поделились выпуском?",
      dutyBefore: "Расскажите о серии в своём открытом аккаунте в соцсети и пришлите нам ссылку на пост",
      dutyBy: " до ",
      dutyAfter: ". Так редакция видит, что условие тарифа выполнено.",
      free: "Расскажите о серии в своей соцсети, чтобы её нашли ваши читатели. Если поделились, пришлите нам ссылку на пост: так мы увидим, откуда приходят читатели.",
      seriesLink: "Ссылка на серию для вашего поста",
      postLink: "Ссылка на ваш пост",
      placeholder: "https://t.me/ваш_канал/123",
      sending: "Отправляем…",
      send: "Отправить в редакцию",
      sent: "Готово, ссылка у редакции.",
      dutyNote: "Подойдёт пост в открытом аккаунте, который виден всем без подписки. Закрытые группы, личные сообщения и «истории» не засчитываются.",
      sentOn: (date: string) => `отправлено ${date}`,
    },
  }
);

export function useShareLinks(enabled = true) {
  const [series, setSeries] = useState<ShareLinkSeries[] | null>(null);
  // Whether a contract asks for the posts (and so for a date); null while loading.
  const [duty, setDuty] = useState<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    // A closed Workshop or a failed load simply shows nothing here.
    loadShareLinks().then((next) => live && setSeries(next), () => live && setSeries([]));
    loadMyAgreement().then(
      (agreement) => live && setDuty(Boolean(agreement && agreement.payState !== "cancelled")),
      () => live && setDuty(false),
    );
    return () => {
      live = false;
    };
  }, [enabled]);
  const submit = useCallback(async (bokId: string, url: string) => {
    setSeries(await submitShareLink(bokId, url));
  }, []);
  return { series, submit, duty: duty === true };
}

export function shareDeadline(publishedAt: string | null | undefined) {
  if (!publishedAt) return null;
  return new Date(new Date(publishedAt).getTime() + shareLinkDays * 86_400_000);
}

function day(date: Date, language: UiLanguage, month: "long" | "2-digit" = "long") {
  return date.toLocaleDateString(intlLocale(language), month === "long" ? { day: "numeric", month: "long" } : { day: "2-digit", month: "2-digit" });
}

/** The quiet line under a published Series on the desk home. */
export function shareMarker(entry: ShareLinkSeries | undefined, duty: boolean, language: UiLanguage) {
  if (!entry) return null;
  const t = words[language];
  if (entry.links.length) return t.markerSent;
  if (!duty) return null;
  const deadline = shareDeadline(entry.publishedAt);
  if (!deadline) return null;
  return deadline.getTime() >= Date.now() ? t.markerBy(day(deadline, language, "2-digit")) : t.markerWaiting;
}

export function ShareBlock({ bokId, shares }: { bokId: string; shares: ReturnType<typeof useShareLinks> }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const entry = shares.series?.find((item) => item.bokId === bokId);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (!entry) return null;

  const deadline = shares.duty ? shareDeadline(entry.publishedAt) : null;
  const seriesUrl = bokShareUrl({ id: entry.bokId, slug: entry.slug }, typeof window === "undefined" ? "https://tryboks.com" : window.location.origin);

  async function send() {
    if (!url.trim() || busy) return;
    setBusy(true);
    setProblem(null);
    setSent(false);
    try {
      await shares.submit(bokId, url.trim());
      setUrl("");
      setSent(true);
    } catch (error) {
      setProblem(error instanceof WorkshopError ? error.message : t.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="desk-share">
      <h3>{t.title}</h3>
      {shares.duty ? (
        <p className="desk-calm">
          {t.dutyBefore}
          {deadline ? <>{t.dutyBy}<b>{day(deadline, language)}</b></> : null}
          {t.dutyAfter}
        </p>
      ) : (
        <p className="desk-calm">{t.free}</p>
      )}
      <span className="desk-label">{t.seriesLink}</span>
      <ShareLinkPair url={seriesUrl} language={language} />
      <form
        className="desk-share-form"
        // The browser's own url check refuses «vk.com/wall…» without https://; the server adds it.
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="desk-label" htmlFor={`share-${bokId}`}>
          {t.postLink}
        </label>
        <div className="desk-inline">
          <input
            id={`share-${bokId}`}
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder={t.placeholder}
            value={url}
            maxLength={500}
            onChange={(event) => {
              setUrl(event.target.value);
              setProblem(null);
              setSent(false);
            }}
          />
          <button type="submit" className="desk-btn desk-btn-ink" disabled={busy || !url.trim()}>
            {busy ? t.sending : t.send}
          </button>
        </div>
        {problem ? <p className="desk-warn">{problem}</p> : null}
        {sent ? <p className="desk-calm">{t.sent}</p> : null}
        {shares.duty ? <p className="desk-calm">{t.dutyNote}</p> : null}
      </form>
      {entry.links.length ? (
        <ul className="desk-share-sent">
          {entry.links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer noopener">
                {link.url}
              </a>
              <small>{t.sentOn(day(new Date(link.at), language))}</small>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
