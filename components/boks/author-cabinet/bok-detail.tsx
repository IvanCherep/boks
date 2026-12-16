"use client";

import { useEffect, useRef, useState } from "react";
import { Clock3, Heart, Maximize2, MessageCircle, Play } from "lucide-react";
import { editorialInbox, context, loadComments, loadMyBokText, piece, publicationFor, useCabinet, useEditorialChat } from "@/components/boks/author-cabinet/cabinet-data";
import { loadMyBokStats } from "@/components/boks/supabase-browser-data";
import { bokPath, manuscriptPath, sharePath, type BokPanel } from "@/lib/boks/author/cabinet-route";
import { MusicCreditField } from "../author-desk/music-credit";
import { DeskDialog, EditorialChat } from "../author-desk/publication";
import { defineMessages } from "@/lib/i18n/messages";
import { threadOrder } from "@/components/boks/author-cabinet/cabinet-data";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { useMessages } from "@/components/boks/ui-language";
import type { AuthorBokSubmission } from "../client-types";
import { ItalicText } from "../italic-text";
import { formatDate, statusLabel } from "./library";
import type { CabinetWords } from "./messages";
import { Icon, Thumb } from "./ui";
import "./bok-detail.css";

const labels = defineMessages({
  thread:"Discuss with editors",
  share: "Share",
  openCover: "View cover", close: "Close", watch: "Watch", newTab: "Opens in a new tab",
  smaller: "Smaller type", bigger: "Larger type", back: "Back", finish: "Completion rate",
  missing: "This bok is unavailable.", total: "Total reading time",
  min: "min", hours: "h", reader: "Read text", week: "Last 7 days",
}, {ru: {
  thread:"Обсудить с редакцией",
  share: "Поделиться",
  openCover: "Посмотреть обложку", close: "Закрыть", watch: "Смотреть", newTab: "Откроется в новой вкладке",
  smaller: "Уменьшить шрифт", bigger: "Увеличить шрифт", back: "Назад", finish: "Доля дочитываний",
  missing: "Бок недоступен.", total: "Общее время чтения",
  min: "мин", hours: "ч", reader: "Читать текст", week: "За 7 дней",
}});

type Stats = NonNullable<Awaited<ReturnType<typeof loadMyBokStats>>>;
type Metrics = Stats["metrics"];
type Props = {
  bokId: string;
  item: AuthorBokSubmission | null;
  coverOf: (id: string) => string | null;
  w: CabinetWords;
  language: UiLanguage;
  focusStats: boolean;
  panel: BokPanel;
  onDismiss: () => void;
  onPanel: (next:BokPanel) => void;
  reading: boolean;
  onBack: () => void;
  onMenu: () => void;
  shareArt: () => void;
  onRead: () => void;
  closeReader: () => void;
};

function Watch({ url, seconds }: { url: string; seconds: number }) {
  const t = useMessages(labels);
  const duration = Math.round(seconds);
  return (
    <a className="bk-control bk-watch" href={url} target="_blank" rel="noopener noreferrer" title={t.newTab}>
      <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />
      {t.watch}
      {duration > 0 && <span>{Math.floor(duration / 60)}:{String(duration % 60).padStart(2, "0")}</span>}
    </a>
  );
}

function Cover({ src, id, focus, title }: { src?: string | null; id: string; focus?: string; title: string }) {
  const t = useMessages(labels);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!src) return <div className="bk-cover"><Thumb id={id} title={title} /></div>;
  return (
    <>
      <button className="bk-cover" aria-label={t.openCover} type="button" onClick={() => dialog.current?.showModal()}>
        <img alt="" src={src} style={{objectPosition:focus}} />
        <span><Maximize2 aria-hidden="true"/></span>
      </button>
      <dialog ref={dialog} className="bk-lightbox" aria-label={t.openCover} onClick={() => dialog.current?.close()}>
        <img src={src} alt={title} />
        <button type="button" aria-label={t.close}><Icon name="x" /></button>
      </dialog>
    </>
  );
}

function TextReader({ id, title, byline, series, duration, close }: {
  id: string; title: string; byline: string; series?: string | null; duration: number; close: () => void;
}) {
  const t = useMessages(labels);
  // The whole text is read only when it is opened (`get_my_bok_text`), never with the library.
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadMyBokText(id).then(answer => { if (live) setText(answer?.text ?? ""); }).catch(() => { if (live) setText(""); });
    return () => { live = false; };
  }, [id]);
  const [size, setSize] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({preventScroll: true});
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);
  return (
    <main className="bk-reading" aria-label={t.reader}>
      <header>
        <button type="button" className="au-return" onClick={close}><Icon name="back" />{t.back}</button>
        <div className="bk-reading-tools">
          <button aria-label={t.smaller} type="button" disabled={size <= -2} onClick={() => setSize(s => s-1)}>A</button>
          <button aria-label={t.bigger} type="button" disabled={size >= 3} onClick={() => setSize(s => s+1)}>A</button>
          {series && <Watch url={series} seconds={duration}/>}
        </div>
      </header>
      <article>
        <p>{byline}</p>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        <div className="bk-verse" style={{fontSize: `calc(clamp(19px, 2.1vw, 24px) + ${size * 2}px)`}}>
          {text === null ? <p className="desk-note" aria-busy="true">…</p> : <ItalicText text={text} />}
        </div>
      </article>
    </main>
  );
}

function ReadingNumbers({ metrics: m, w, language }: { metrics: Metrics; w: CabinetWords; language: UiLanguage }) {
  const t = useMessages(labels);
  const steps = [[w.impressions, m.impressions], [w.starts, m.starts], [w.completes, m.completes]] as const;
  const largest = Math.max(...steps.map(([,value]) => value));
  const rate = m.starts > 0 ? m.finishRate : null;
  const count = new Intl.NumberFormat(language === "ru" ? "ru-RU" : "en-GB");
  const hours = Math.floor(m.minutes / 60);
  const minutes = m.minutes % 60;
  const duration = [hours ? hours + " " + t.hours : "", minutes || !hours ? minutes + " " + t.min : ""].filter(Boolean).join(" ");
  const reactions = [[<Heart key="likes" aria-hidden/>, w.likes, m.likes], [<MessageCircle key="comments" aria-hidden/>, w.comments, m.comments], [<Icon key="shares" name="share"/>, w.shares, m.shares]] as const;
  return (
    <div className="bk-report">
      <div className="bk-reach">
        <strong>{count.format(m.readers)}</strong>
        <div><b>{w.readerDetail}</b><p>{t.week} · {count.format(m.readersWeek)}</p></div>
      </div>
      <div className="bk-completion">
        <div className="bk-ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46"/>
            {rate != null && <circle cx="50" cy="50" r="46" pathLength="100" strokeDasharray={`${rate} 100`}/>}
          </svg>
          {rate == null ? "—" : rate + "%"}
        </div>
        <div><b>{t.finish}</b><p>{w.ratio(m.completes,m.starts)}</p></div>
      </div>
      <dl className="bk-reactions">
        {reactions.map(([symbol,label,n])=><div key={label}>
          <dt>{symbol}{label}</dt><dd>{count.format(n)}</dd>
        </div>)}
      </dl>
      <dl className="bk-funnel">
        {steps.map(([label,n])=><div key={label}>
          <dt>{label}</dt><dd><span aria-hidden="true"><i style={{width:(largest ? n/largest*100 : 0)+"%"}}/></span><strong>{count.format(n)}</strong></dd>
        </div>)}
      </dl>
      <div className="bk-times">
        <span title={w.minutesHint}><Clock3 aria-hidden/>{t.total} <strong>{duration}</strong></span>
        <span>{m.lastReadAt ? w.lastRead(formatDate(m.lastReadAt, language)) : w.neverRead}</span>
      </div>
    </div>
  );
}

export function BokDetail({bokId, item, coverOf, focusStats, panel, onPanel, onDismiss, reading, onBack, onMenu, onRead, closeReader, shareArt, w, language}: Props) {
  const t = useMessages(labels);
  useCabinet();
  useEditorialChat();
  const [stats, setStats] = useState<Stats | null>();
  const [failed, setFailed] = useState(false);
  const sections = useRef<HTMLElement>(null);
  const work = piece(bokId);
  const manuscript = manuscriptPath(work, reading ? "read" : panel);
  const title = work?.title || item?.title || w.untitled;
  const published = work?.status === "published";
  const publication = publicationFor(bokId);
  const author = item?.authorName || context().profile.name;
  const unread = editorialInbox().topics.get(bokId)?.unread || 0;

  useEffect(() => {
    if (manuscript) { window.location.replace(manuscript); return; }
    if (!work) return;
    let active = true;
    loadMyBokStats(bokId)
      .then(data => { if(active) setStats(data); })
      .catch(() => { if(active) setFailed(true); });
    return () => { active = false; };
  }, [bokId, manuscript]);

  useEffect(() => {
    if (!focusStats) return;
    const frame = requestAnimationFrame(() => sections.current?.scrollIntoView({block:"start"}));
    return () => cancelAnimationFrame(frame);
  }, [focusStats]);

  if (manuscript) return null;
  if (reading && published) {
    return <TextReader id={bokId} title={title} byline={author}
      series={publication?.series} duration={work.duration} close={closeReader}/>;
  }
  const cover = coverOf(bokId);
  const date = work?.series?.publishedAt || work?.publishedAt;

  return (
    <main className="page bk-detail">
      <header className="bk-top">
        <button type="button" className="au-return" onClick={onBack}><Icon name="back"/>{window.history.state?.fromProfile ? w.pageTitle : w.cabinet}</button>
        {item && <button type="button" className="icon-btn" aria-label={w.actions} onClick={onMenu}><Icon name="more" /></button>}
      </header>
      {!work ? <p className="desk-note">{t.missing}</p> : <>
        <section className="bk-intro">
          <Cover src={cover} id={bokId} focus={work.focus} title={title} />
          <div className="bk-summary">
            <div className="bk-identity">
              <p className="bk-date">{statusLabel(work.status, w)}{published && date && <> <time dateTime={date}>{formatDate(date,language)}</time></>}</p>
              <h1>{title}</h1>
            </div>
            {published && (
              <div className="bk-modes">
                <button type="button" className="bk-control bk-read" onClick={onRead}><Icon name="book"/>{w.view}</button>
                {publication?.series && <Watch url={publication.series} seconds={work.duration} />}
                {publication && <a className="bk-control bk-share-open" href={sharePath(bokId)}
                  onClick={event=>{
                    if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    shareArt();
                  }}>
                  <Icon name="share"/>{t.share}
                </a>}
              </div>
            )}
            {published && <div className="bk-tools">
              <a href={bokPath(bokId,"thread")} aria-haspopup="dialog" onClick={e=>{
                if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
                e.preventDefault();
                onPanel("thread");
              }}>
                <Icon name="comment"/>{t.thread}
                {unread>0 && <small>{unread}</small>}
              </a>
            </div>}
          </div>
        </section>
        <section ref={sections} className="bk-stats" aria-label={w.stats}>
          <div className="bk-stat-head">
            <h2>{w.stats}</h2>
          </div>
          {failed ? <p className="desk-note">{w.statsFailed}</p>
            : stats === undefined ? <p className="desk-note">{w.loading}</p>
            : !stats ? <p className="desk-note">{published ? w.noStats : w.statsWaiting}</p>
            : <ReadingNumbers metrics={stats.metrics} w={w} language={language}/>}
        </section>
        {published && <BokDiscussion bokId={bokId} w={w} language={language} />}
        {published && panel==="thread" && <EditorialChat initialBok={bokId} onClose={onDismiss}/>}
        {published && panel==="music" && (
          <DeskDialog label={w.musicCredit} close={onDismiss} styleName="bk-dialog">
            <div className="bk-panels">
              <div className="bk-panel-head">
                {cover && <img src={cover} alt="" style={{objectPosition:work.focus}}/>}
                <div><small>{title}</small><h2>{w.musicCredit}</h2></div>
                <button type="button" className="ed-round ed-close" aria-label={t.close} onClick={onDismiss}><Icon name="x"/></button>
              </div>
              <MusicCreditField bokId={bokId} compact/>
            </div>
          </DeskDialog>
        )}
      </>}
    </main>
  );
}

type Discussion = Awaited<ReturnType<typeof loadComments>>;

function BokDiscussion({ bokId, w, language }: {
  bokId: string;
  w: CabinetWords;
  language: UiLanguage;
}) {
  const [comments, setComments] = useState<Discussion>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const pageSize = 20;
  const [limit, setLimit] = useState(pageSize);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    loadComments(bokId, controller.signal)
      .then(list => { if (active) setComments(threadOrder(list)); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [bokId, attempt]);

  const parents = new Map(comments?.map(c => [c.id, c.handle]));
  const {me, profile} = context();
  return (
    <>
      <h2 className="bk-section-title">{w.latestComments}{comments && <small>{comments.length}</small>}</h2>
      <section aria-live="polite" aria-label={w.latestComments}>
        {failed ? (
          <div className="desk-note">
            {w.commentsFailed}{" "}
            <button type="button" className="btn btn-quiet" onClick={() => { setFailed(false); retry(n => n + 1); }}>{w.retry}</button>
          </div>
        ) : !comments ? <p className="desk-note">{w.loadingComments}</p>
          : !comments.length ? <p className="desk-note">{w.noComments}</p>
          : comments.slice(0, limit).map(comment => {
            const parent = comment.parentId != null ? parents.get(comment.parentId) : null;
            const reply = comment.parentId != null && parents.has(comment.parentId);
            return (
              <article key={comment.id} className={reply ? "comment-item bk-reply" : "comment-item"}>
                {comment.handle === me.id && profile.image
                  ? <img className="comment-letter" src={profile.image} alt="" />
                  : <span className="comment-letter" aria-hidden="true">{comment.handle?.slice(0, 1).toUpperCase() || "·"}</span>}
                <div>
                  <div className="comment-byline">
                    {comment.handle && <strong>@{comment.handle}</strong>}
                    {comment.parentId != null && <small>{w.reply}{parent ? ` @${parent}` : ""}</small>}
                    <time dateTime={comment.createdAt}>{formatDate(comment.createdAt, language)}</time>
                  </div>
                  <p>{comment.body}</p>
                  {comment.likes > 0 && <small className="bk-likes" aria-label={w.likes}><Icon name="heart" /> {comment.likes}</small>}
                </div>
              </article>
            );
          })}
        {comments && comments.length > limit && (
          <button type="button" className="btn btn-quiet" onClick={() => setLimit(n => n + pageSize)}>{w.more}</button>
        )}
      </section>
    </>
  );
}
