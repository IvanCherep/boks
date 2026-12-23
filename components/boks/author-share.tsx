"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AuthorPageIdentity } from "@/components/boks/author-portrait-page";
import { canShareKitFile, kitWords, useKitCard, type KitState, type KitSubject } from "@/components/boks/story-kit/kit-editor";
import { drawKitCard, kitSize, type KitCard, type KitFormat, type PageWork } from "@/components/boks/story-kit/kit-render";
import { shareToStory } from "@/components/boks/story-kit/kit-share";
import { useAuthorName } from "@/components/boks/author-name";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorShareTitle, russianShareUrl } from "@/lib/boks/share-link";
import { defineMessages } from "@/lib/i18n/messages";

/**
 * "Share this author" (design v157): the link with the preview a messenger
 * shows for it, and the page as a picture for a story or a post. The preview
 * comes from the page's own meta tags (`/a/<handle>/preview`); the pictures
 * are the "For social media" cards (`docs/story-kit.md`), drawn in the browser.
 */

const labels = defineMessages(
  {
    title: "Share this author",
    close: "Close",
    format: "Format",
    link: "Link",
    story: "Story",
    post: "Post",
    design: "Design",
    copy: "Copy link",
    copied: "Link copied",
    manual: "Select and copy the link",
    world: "Telegram and others",
    ru: "VK, OK, Dzen",
    save: "Save card",
    share: "Share",
    shareCard: "Share card",
    retry: "Retry",
    pause: "Pause preview",
    play: "Play preview",
    preview: "Link preview",
    telegram: "Telegram",
    still: "Still image",
    loading: "Loading preview…",
    missing: "No public link preview yet.",
    unavailable: "Couldn’t load the link preview.",
    sticker: "Link copied: paste it into the story’s “Link” sticker",
    sendError: "Couldn’t share. Save the card and send it as an image.",
  },
  {
    ru: {
      title: "Поделиться автором",
      close: "Закрыть",
      format: "Формат",
      link: "Ссылка",
      story: "Сторис",
      post: "Пост",
      design: "Оформление",
      copy: "Скопировать ссылку",
      copied: "Ссылка скопирована",
      manual: "Выделите и скопируйте ссылку",
      world: "Telegram и другие",
      ru: "ВКонтакте, ОК, Дзен",
      save: "Сохранить карточку",
      share: "Поделиться",
      shareCard: "Поделиться карточкой",
      retry: "Повторить",
      pause: "Остановить превью",
      play: "Воспроизвести превью",
      preview: "Превью ссылки",
      telegram: "Telegram",
      still: "Без анимации",
      loading: "Загружаем превью…",
      missing: "У этой ссылки пока нет публичного превью.",
      unavailable: "Не удалось загрузить превью.",
      sticker: "Ссылка скопирована: вставьте её в стикер «Ссылка» в сторис",
      sendError: "Не удалось поделиться. Сохраните карточку и отправьте её как изображение.",
    },
  }
);

const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";
const aborted = (error: unknown) => error instanceof Error && error.name === "AbortError";

export function AuthorShare({ identity, link, works, onClose }: {
  identity: AuthorPageIdentity;
  /** The go. link, as `authorShareUrl` gives it. */
  link: string;
  works: PageWork[];
  onClose: () => void;
}) {
  const t = useMessages(labels);
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<KitFormat | "link">("link");
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="ap-sheet"
      aria-labelledby="ap-share-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <div className="ash-share-panel" data-format={tab}>
        <header>
          <h2 id="ap-share-title">{t.title}<b aria-hidden="true">.</b></h2>
          <button type="button" aria-label={t.close} onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </header>
        <div className="ash-formats" role="group" aria-label={t.format}>
          {(["link", "story", "post"] as const).map((value) => (
            <button type="button" key={value} aria-pressed={value === tab} onClick={() => setTab(value)}>
              {value === "link" ? <Icon name="link" /> : <i />}
              {t[value]}
              {value !== "link" && <span>{value === "story" ? "9:16" : "4:5"}</span>}
            </button>
          ))}
        </div>
        {tab === "link"
          ? <LinkPreview handle={identity.handle} name={identity.name} link={link} />
          : <PageCards identity={identity} works={works} link={link} format={tab} />}
      </div>
    </dialog>
  );
}

type Preview = { title: string; description: string; image: string | null; video: string | null };

/** The card a messenger draws for the link: as Telegram plays it, or still, as the rest show it. */
function LinkPreview({ handle, name, link }: { handle: string; name: string; link: string }) {
  const t = useMessages(labels);
  const [result, setResult] = useState<Preview | "loading" | "missing" | "unavailable">("loading");
  const [attempt, setAttempt] = useState(0);
  const [still, setStill] = useState(false);
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const request = new AbortController();
    fetch(`/a/${encodeURIComponent(handle)}/preview`, { signal: request.signal })
      .then(async (answer) => {
        const data = answer.ok ? ((await answer.json()) as Preview) : null;
        if (!request.signal.aborted) setResult(data?.title ? data : answer.status === 404 ? "missing" : "unavailable");
      })
      .catch(() => { if (!request.signal.aborted) setResult("unavailable"); });
    return () => request.abort();
  }, [handle, attempt]);

  /** A picture that does not load is left out; with neither left there is no preview to show. */
  const failed = (part: "image" | "video") => setResult((current) => {
    if (typeof current === "string") return current;
    const next = { ...current, [part]: null };
    return next.image || next.video ? next : "unavailable";
  });
  const chooseStill = (value: boolean) => {
    setStill(value);
    if (value) setPlaying(false);
  };

  const media = typeof result === "string" ? null : result;
  const address = still ? russianShareUrl(link) : link;
  const moving = Boolean(media?.video && (!still || !media.image));

  return (
    <>
      <figure className="ash-link-preview" aria-label={t.preview}>
        <a dir="ltr" href={address} target="_blank" rel="noreferrer">{address.replace(/^https?:\/\//, "")}</a>
        {!media ? (
          <div className="ash-preview-state" role="status">
            {t[result as "loading" | "missing" | "unavailable"]}
            {result === "unavailable" && <button type="button" onClick={() => { setResult("loading"); setAttempt((count) => count + 1); }}>{t.retry}</button>}
          </div>
        ) : (
          <div className="ash-link-body" translate="no">
            <span>boks</span>
            <strong>{media.title}</strong>
            {media.description && <p>{media.description}</p>}
            <div className="ash-link-art">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {media.image && <img src={media.image} alt={name} onError={() => failed("image")} />}
              {moving && media.video && <>
                <video ref={player} src={media.video} poster={media.image ?? undefined} muted loop playsInline
                  autoPlay={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
                  onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => failed("video")} />
                <button type="button" aria-label={playing ? t.pause : t.play}
                  onClick={() => {
                    const video = player.current;
                    if (video?.paused) void video.play().catch(() => setPlaying(false));
                    else video?.pause();
                  }}>
                  <Icon name={playing ? "pause" : "play"} />
                </button>
              </>}
            </div>
          </div>
        )}
      </figure>
      <div className="ash-share-links">
        {media?.image && media.video && (
          <div className="ash-variants" role="group" aria-label={t.preview}>
            <h3>{t.preview}</h3>
            <div>
              <button type="button" aria-pressed={!still} onClick={() => chooseStill(false)}>{t.telegram}</button>
              <button type="button" aria-pressed={still} onClick={() => chooseStill(true)}>{t.still}</button>
            </div>
          </div>
        )}
        <Links name={name} handle={handle} link={link} onChoose={chooseStill} />
      </div>
    </>
  );
}

/**
 * The address for Telegram and the rest of the world, and the one for social
 * networks in Russia (`lib/boks/share-link.ts`). Only readers in Russian need
 * the second, as in `share/share-link-pair.tsx`.
 */
function Links({ name, handle, link, onChoose }: { name: string; handle: string; link: string; onChoose: (still: boolean) => void }) {
  const t = useMessages(labels);
  const russian = russianShareUrl(link);
  const pair = useUiLanguage() === "ru" && russian !== link;
  const links = pair ? [{ url: link, label: t.world }, { url: russian, label: t.ru }] : [{ url: link, label: t.copy }];
  const [copied, setCopied] = useState("");
  // No clipboard (an old browser, a denied permission): the link to copy by hand.
  const [manual, setManual] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(""), 2300);
    return () => window.clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (!manual) return;
    input.current?.focus();
    input.current?.select();
  }, [manual]);

  async function copy(url: string) {
    onChoose(pair && url === russian);
    setManual("");
    setCopied("");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      setManual(url);
    }
  }
  async function send(url: string) {
    onChoose(pair && url === russian);
    try {
      await navigator.share({ title: authorShareTitle(name, handle), url });
    } catch (error) {
      if (!aborted(error)) await copy(url);
    }
  }

  return (
    <div className="ash-copy-links">
      {pair && <h3>{t.copy}</h3>}
      {links.map(({ url, label }) => (
        <div key={url} className="ash-share-row">
          <button type="button" data-copied={copied === url} aria-label={pair ? `${t.copy}, ${label}` : t.copy} onClick={() => void copy(url)}>
            <span aria-live="polite">{copied === url ? t.copied : label}</span>
            <Icon name={copied === url ? "check" : "copy"} />
          </button>
          {canShare() && (
            <button className="ash-share-send" type="button" aria-label={pair ? `${t.share}, ${label}` : t.share} onClick={() => void send(url)}>
              <Icon name="send" />
            </button>
          )}
        </div>
      ))}
      {manual && (
        <label>
          {t.manual}
          <input dir="ltr" ref={input} readOnly value={manual} onFocus={(event) => event.target.select()} />
        </label>
      )}
    </div>
  );
}

/** The page as a picture, 9:16 or 4:5, in the three designs of "For social media". */
function PageCards({ identity, works, link, format }: { identity: AuthorPageIdentity; works: PageWork[]; link: string; format: KitFormat }) {
  const t = useMessages(labels);
  const k = useMessages(kitWords);
  const locale = useUiLanguage();
  const authorName = useAuthorName();
  const subject = useMemo<KitSubject>(
    () => ({ kind: "page", name: identity.name, photo: identity.photo ?? null, photoFocus: identity.focus, items: works }),
    [identity.name, identity.photo, identity.focus, works]
  );
  const kit = useKitCard(subject, identity.handle, format);
  const { setFormat } = kit;
  useEffect(() => { setFormat(format); }, [format, setFormat]);
  const [notice, setNotice] = useState("");
  const size = kitSize[format];
  // The last picture stays until the next is ready, but never in the other format's frame.
  const shown = kit.pictureFormat === format ? kit.picture : null;
  const ready = kit.ready && Boolean(shown);

  async function send(file: File) {
    setNotice("");
    // The link goes to the clipboard in the same tap, for the story's "Link" sticker.
    const { outcome, copied } = await shareToStory(file, locale === "ru" ? russianShareUrl(link) : link, { share: (data) => navigator.share(data), clipboard: navigator.clipboard });
    if (outcome === "failed") setNotice(t.sendError);
    else if (copied && format === "story") setNotice(t.sticker);
  }

  return (
    <>
      <figure className="ash-export" aria-busy={!ready && !kit.failed}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a picture drawn here, as a blob */}
        {shown && !kit.failed && <img src={shown.url} alt={authorName(identity.name)} width={size.width} height={size.height} />}
        {(kit.failed || !shown) && <span role="status">{kit.failed ? k.failed : k.drawing}</span>}
      </figure>
      <div className="ash-export-tools">
        {kit.styles.length > 1 && <>
          <h3>{t.design}</h3>
          <div className="ash-samples" role="group" aria-label={t.design}>
            {kit.styles.map((style) => (
              <button key={style} type="button" aria-pressed={kit.style === style} onClick={() => { kit.setStyle(style); setNotice(""); }}>
                <Sample card={kit.cardFor(style, format)} />
                {k.styles[style]}
              </button>
            ))}
          </div>
        </>}
        <div className="ash-share-row">
          {kit.failed
            ? <button type="button" onClick={kit.retry}>{t.retry}</button>
            : <a className="ash-save" href={ready ? shown?.url : undefined} download={kit.fileName} aria-disabled={!ready}><Icon name="save" />{t.save}</a>}
          {ready && kit.file && canShareKitFile(kit.file) && (
            <button className="ash-share-send" type="button" aria-label={t.shareCard} onClick={() => { if (kit.file) void send(kit.file); }}><Icon name="send" /></button>
          )}
        </div>
        <small role="status">{notice || `JPG · ${size.width} × ${size.height}`}</small>
      </div>
    </>
  );
}

/** A design at the size of a stamp, drawn by the same engine as the card. */
function Sample({ card }: { card: ReturnType<KitState["cardFor"]> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(card);
  useEffect(() => {
    let live = true;
    drawKitCard(JSON.parse(key) as KitCard, 162)
      .then((picture) => {
        const node = canvas.current;
        if (!node || !live) return;
        node.width = picture.width;
        node.height = picture.height;
        node.getContext("2d")?.drawImage(picture, 0, 0);
      })
      .catch(() => undefined); // The name of the design is under it.
    return () => { live = false; };
  }, [key]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

const icons = {
  close: <path d="m6 6 12 12M6 18 18 6" />,
  link: <path d="M9 17H7A5 5 0 0 1 7 7h2m6 0h2a5 5 0 0 1 0 10h-2m-7-5h8" />,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2.5" /><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8" /></>,
  check: <path d="m4 12 5 5L20 6" />,
  send: <path d="m3 4 19 8-19 8 4-8zm4 8h15" />,
  save: <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />,
  play: <path d="M7 4.5v15l12-7.5z" />,
  pause: <path d="M7 5h3v14H7zm7 0h3v14h-3z" />,
} satisfies Record<string, ReactNode>;

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{icons[name]}</svg>;
}
