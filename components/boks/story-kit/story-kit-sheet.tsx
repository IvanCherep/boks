"use client";

import { useEffect, useState, type ReactNode } from "react";
import "@/app/story-kit.css";
import { Icon, Sheet } from "@/components/boks/author-cabinet/ui";
import { ShareBlock, useShareLinks } from "@/components/boks/author-desk/share-links";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { loadBokSlug } from "@/components/boks/supabase-browser-data";
import { authorShareUrl, bokShareUrl, russianShareUrl } from "@/lib/boks/share-link";
import { defineMessages } from "@/lib/i18n/messages";
import { kitSize } from "./kit-render";
import { shareToStory } from "./kit-share";
import { LinkPreview } from "./link-preview";
import { canShareKitFile, KitOptions, KitPreview, useKitCard, type KitSubject } from "./kit-editor";

export type { KitSubject } from "./kit-editor";

/**
 * "For social media" (`docs/story-kit.md`): ready pictures for stories and
 * posts about the author's page or one of their works, in the boks look, to
 * save or send straight to a story from the phone's share sheet.
 */

const words = defineMessages(
  {
    title: "For social media",
    close: "Close",
    intro: "Pictures for stories and posts, in the boks look. Save one, or send it straight to a story.",
    share: "Share to a story",
    save: "Save the picture",
    copied: "The link is copied: paste it into the “Link” sticker.",
    notCopied: "Copy the link with a button below.",
    shareFailed: "The phone did not open its menu. Save the picture and post it from your gallery.",
    saved: "Saved to downloads.",
    howTitle: "How to post",
    how: {
      instagram: "Instagram: choose Instagram in the menu, then Story. Add the “Link” sticker and paste the address, it is already copied.",
      vk: "VK: choose VK, then Story, and add the “Link” sticker with the same address.",
      telegram: "Telegram: from the menu the picture goes to a chat or a channel. For a story, save it and pick it in Telegram, New story; the link goes into the caption.",
      other: "No network you need in the menu? Choose “Save image” there and post the picture from your gallery.",
    },
    linkTitle: "The link, by hand",
    linkHint: "If it did not copy, or for a post: the address for Russian networks, and the one Telegram previews.",
    noFrames: "This Series has no pictures to show yet.",
    page: "My page",
    library: "Your boks",
    shareShort: "Share",
    download: "Download image",
    started: "Download started",
    howPost: "How to post",
    bokLink: "Copy bok link",
    pageLink: "Copy page link",
    format: "Format",
    link: "Link",
    story: "Story 9:16",
    post: "Post 4:5",
  },
  {
    ru: {
      title: "Для соцсетей",
      close: "Закрыть",
      intro: "Готовые картинки для сторис и постов в стиле boks. Сохраните или сразу отправьте в сторис.",
      share: "Поделиться в сторис",
      save: "Сохранить картинку",
      copied: "Ссылка скопирована: вставьте её в стикер «Ссылка».",
      notCopied: "Скопируйте ссылку кнопкой ниже.",
      shareFailed: "Телефон не открыл меню. Сохраните картинку и выложите её из галереи.",
      saved: "Сохранено в загрузки.",
      howTitle: "Как выложить",
      how: {
        instagram: "Instagram: в меню выберите Instagram, затем «История». Добавьте стикер «Ссылка» и вставьте адрес — он уже скопирован.",
        vk: "ВКонтакте: выберите ВКонтакте, затем «История», и добавьте стикер «Ссылка» с тем же адресом.",
        telegram: "Telegram: из меню картинка уходит в чат или канал. Для истории сохраните её и выберите в Telegram → «Новая история», ссылку — в подпись.",
        other: "Нужной соцсети нет в меню? Нажмите там «Сохранить изображение» и выложите картинку из галереи.",
      },
      linkTitle: "Ссылка вручную",
      linkHint: "Если не скопировалась или нужна для поста: адрес для российских соцсетей и тот, что показывает превью в Telegram.",
      noFrames: "У этой Series пока нет кадров.",
      page: "Моя страница",
      library: "Ваши боки",
      shareShort: "Поделиться",
      download: "Скачать картинку",
      started: "Скачивание началось",
      howPost: "Как опубликовать",
      bokLink: "Скопировать ссылку на бок",
      pageLink: "Скопировать ссылку на страницу",
      format: "Формат",
      link: "Ссылка",
      story: "Сторис 9:16",
      post: "Пост 4:5",
    },
  }
);

export function StoryKitSheet({ subject, handle, onClose }: { subject: KitSubject; handle: string; onClose: () => void }) {
  const w = useMessages(words);
  const device = useUiLanguage();
  const kit = useKitCard(subject, handle);
  const [notice, setNotice] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const work = subject.kind === "work" ? subject : null;
  useEffect(() => {
    if (!work) return;
    let live = true;
    void loadBokSlug(work.bokId).then((value) => { if (live) setSlug(value); });
    return () => { live = false; };
  }, [work]);

  const { picture, file, fileName, ready } = kit;
  const canShareFile = canShareKitFile(file);
  const pageUrl = typeof window === "undefined" ? "" : work ? bokShareUrl({ id: work.bokId, slug }, window.location.origin) : authorShareUrl(handle, window.location.origin);
  // A link sticker shows no preview, so it takes the direct address: no detour abroad for a reader in Russia.
  // Readers in Russia get the address their networks reach; everyone else the international one.
  const stickerLink = device === "ru" ? russianShareUrl(pageUrl) : pageUrl;

  async function share() {
    if (!file) return;
    const { outcome, copied } = await shareToStory(file, stickerLink, { share: (data) => navigator.share(data), clipboard: navigator.clipboard });
    if (outcome === "failed") setNotice(w.shareFailed);
    else setNotice(copied ? w.copied : w.notCopied);
  }

  return (
    // Its own cabinet look wherever it opens: My page, or Studio, which is not inside the cabinet.
    <div className="acab kit-root">
    <Sheet title={w.title} closeLabel={w.close} onClose={onClose}>
      <div className="kit">
        <p className="kit-intro">{w.intro}</p>
        <div className="kit-layout">
          <KitPreview kit={kit} />
          <div className="kit-controls">
            <KitOptions kit={kit} onNotice={setNotice} />
            {notice && <p className="kit-notice" role="status">{notice}</p>}
            <div className="kit-actions">
              {canShareFile && <button type="button" className="btn" disabled={!ready} onClick={() => void share()}>{w.share}</button>}
              <a className={`btn ${canShareFile ? "btn-secondary" : ""}`} href={picture?.url} download={fileName} aria-disabled={!ready} onClick={(event) => { if (!ready) event.preventDefault(); else setNotice(w.saved); }}>
                {w.save}
              </a>
            </div>
            <section className="kit-how" aria-label={w.howTitle}>
              <strong>{w.howTitle}</strong>
              <ul>
                <li>{w.how.instagram}</li>
                <li>{w.how.vk}</li>
                <li>{w.how.telegram}</li>
              </ul>
              <small>{w.how.other}</small>
            </section>
            <section className="kit-link">
              <strong>{w.linkTitle}</strong>
              <small>{w.linkHint}</small>
              <ShareLinkPair url={pageUrl} caption={false} language={device} />
            </section>
          </div>
        </div>
      </div>
    </Sheet>
    </div>
  );
}

/**
 * «Для соцсетей» as a page of the cabinet (design "Boks-Author-Desk",
 * 2026-12-16): the link first, as a messenger shows it, then the pictures
 * for stories (9:16) and posts (4:5). The pictures are the same as the
 * sheet's (`kit-render.ts`); only the page around them is new.
 */
export function StoryKitPage({ subject, handle, onClose, fromLibrary, post }: { post?: boolean; subject: KitSubject; handle: string; onClose: () => void; fromLibrary: boolean }) {
  const w = useMessages(words);
  const shares = useShareLinks(subject.kind === "work");
  useEffect(() => {
    const back = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector(".kit-lightbox[open]")) onClose();
    };
    window.addEventListener("keydown", back);
    return () => window.removeEventListener("keydown", back);
  }, [onClose]);
  const backLabel = fromLibrary && window.history.state?.fromBok && subject.kind === "work" ? subject.title : fromLibrary ? w.library : w.page;
  return (
    <main className="page au-kit">
      <header className="desk-top">
        <button type="button" className="au-return" onClick={onClose}>
          <Icon name="back" />
          {backLabel}
        </button>
      </header>
      <StoryKit
        subject={subject}
        handle={handle}
        heading={
          <div className="au-kit-heading">
            <h1>
              {w.title}
              <span className="au-period">.</span>
            </h1>
            <p>{subject.kind === "work" ? subject.title : subject.name}</p>
          </div>
        }
      >
        {subject.kind === "work" && <ShareBlock bokId={subject.bokId} shares={shares} expanded={post} />}
      </StoryKit>
    </main>
  );
}

type KitMode = "link" | "story" | "post";

function StoryKit({ subject, handle, heading, children }: { subject: KitSubject; handle: string; heading?: ReactNode; children?: ReactNode }) {
  const w = useMessages(words);
  const device = useUiLanguage();
  const [mode, setMode] = useState<KitMode>("link");
  const kit = useKitCard(subject, handle);
  const [notice, setNotice] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const work = subject.kind === "work" ? subject : null;
  useEffect(() => {
    if (!work) return;
    let live = true;
    void loadBokSlug(work.bokId).then((value) => {
      if (live) setSlug(value);
    });
    return () => {
      live = false;
    };
  }, [work]);

  const { picture, file, fileName, ready } = kit;
  const canShareFile = canShareKitFile(file);
  const pageUrl = typeof window === "undefined" ? "" : work ? bokShareUrl({ id: work.bokId, slug }, window.location.origin) : authorShareUrl(handle, window.location.origin);
  const stickerLink = device === "ru" ? russianShareUrl(pageUrl) : pageUrl;
  // What a messenger reads: the page itself, on this site.
  const previewPath = work ? `/b/${encodeURIComponent(slug || work.bokId)}` : `/@${encodeURIComponent(handle)}`;

  async function share() {
    if (!file) return;
    const { outcome, copied } = await shareToStory(file, stickerLink, { share: (data) => navigator.share(data), clipboard: navigator.clipboard });
    if (outcome === "failed") setNotice(w.shareFailed);
    else setNotice(copied ? w.copied : w.notCopied);
  }

  const modes: { id: KitMode; label: string }[] = [
    { id: "link", label: w.link },
    { id: "story", label: w.story },
    { id: "post", label: w.post },
  ];

  return (
    <div className={`kit-layout kit-layout--${mode}`}>
      {heading}
      <div className="kit-segment kit-modes" role="radiogroup" aria-label={w.format}>
        {modes.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={mode === item.id}
            className={mode === item.id ? "is-on" : ""}
            onClick={() => {
              setNotice("");
              setMode(item.id);
              if (item.id !== "link") kit.setFormat(item.id);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {mode === "link" ? (
        <div className="kit-url-preview">
          <LinkPreview key={previewPath} path={previewPath} />
        </div>
      ) : (
        <div className="au-print">
          <KitPreview kit={kit} />
          <span className="kit-size">
            JPG · {kitSize[kit.format].width} × {kitSize[kit.format].height}
          </span>
        </div>
      )}
      <div className="kit-controls">
        {mode !== "link" && (
          <>
            <KitOptions kit={kit} onNotice={setNotice} format={false} />
            <div className="kit-actions">
              {canShareFile && (
                <button type="button" className="btn btn-secondary" disabled={!ready} onClick={() => void share()}>
                  <Icon name="share" />
                  {w.shareShort}
                </button>
              )}
              <a
                className="btn btn-red"
                href={ready ? picture?.url : undefined}
                download={fileName}
                aria-disabled={!ready}
                onClick={(event) => {
                  if (!ready) event.preventDefault();
                  else setNotice(w.started);
                }}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
                </svg>
                {w.download}
              </a>
            </div>
            {notice && (
              <p className="kit-notice" role="status">
                {notice}
              </p>
            )}
          </>
        )}
        <section className="kit-link">
          <h2>{work ? w.bokLink : w.pageLink}</h2>
          <ShareLinkPair compact url={pageUrl} caption={false} language={device} />
        </section>
        {children}
        {mode !== "link" && (
          <details className="au-how">
            <summary>
              {w.howPost}
              <Icon name="plus" />
            </summary>
            <div className="kit-how">
              <ul>
                <li>{w.how.instagram}</li>
                <li>{w.how.vk}</li>
                <li>{w.how.telegram}</li>
              </ul>
              <small>{w.how.other}</small>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
