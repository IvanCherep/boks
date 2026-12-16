"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LayoutGrid, List } from "lucide-react";
import type {
  AuthorBokStatusFilter,
  AuthorBokSubmission,
  AuthorBokSubmissionsPage,
  BokReviewStatus,
} from "@/components/boks/client-types";
import { audience, piece, useCabinet } from "@/components/boks/author-cabinet/cabinet-data";
import { loadMyBokSubmissionsPage } from "@/components/boks/supabase-browser-data";
import { useUiLanguage } from "@/components/boks/ui-language";
import { ItalicText } from "../italic-text";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import type { CabinetWords } from "./messages";
import { Icon, Thumb, useLatest } from "./ui";

const pageSize = 20;

export const emptyCounts: AuthorBokSubmissionsPage["counts"] = {
  all: 0,
  draft: 0,
  pending_review: 0,
  published: 0,
  rejected: 0,
  withdrawn: 0,
  archived: 0,
};

/** The status class the design colours by. */
export function statusClass(status: BokReviewStatus) {
  return status === "pending_review" ? "review" : status;
}

export function statusLabel(status: BokReviewStatus, w: CabinetWords) {
  if (status === "pending_review") return w.statusReview;
  if (status === "published") return w.statusPublished;
  if (status === "rejected") return w.statusRejected;
  if (status === "withdrawn") return w.statusWithdrawn;
  if (status === "archived") return w.statusArchived;
  return w.statusDraft;
}

export function formatDate(value: string | null | undefined, language: UiLanguage) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? value + "T12:00:00" : value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(language === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function shortDate(value:string, language:UiLanguage) {
  const format = new Intl.DateTimeFormat(language==="ru" ? "ru-RU" : "en-GB", {day:"numeric",month:"short",year:"numeric"});
  return format.formatToParts(new Date(value.length===10 ? value+"T12:00:00" : value))
    .filter(part=>part.type!=="literal").map(part=>part.value).join(" ");
}

function WorkRow({
  item,
  w,
  coverOf,
  onOpen,
  onMenu,
}: {
  item: AuthorBokSubmission;
  w: CabinetWords;
  coverOf?: (bokId: string) => string | null;
  onOpen: (item: AuthorBokSubmission) => void;
  onMenu?: (item: AuthorBokSubmission) => void;
}) {
  const status = statusClass(item.status);
  const title = item.title.trim() || w.untitled;
  const language = useUiLanguage();
  const bok = piece(item.id);
  const progress = bok?.series?.workStatus;
  const duration = Math.round(bok?.duration || 0);
  const published = bok?.series?.publishedAt || bok?.publishedAt || item.publishedAt || null;
  const date = formatDate(published, language);
  const pending = progress === "ready" ? w.seriesReady : progress === "changes_requested" ? w.seriesChanges : progress === "preparing" ? w.seriesInWork : w.upcoming;
  let meta: ReactNode;
  if (item.status === "published") {
    meta = (
      <div className="work-meta au-meter">
        {date && published && <time dateTime={published} aria-label={date}>
          <span className="au-full-date">{date}</span>
          <span className="au-short-date">{shortDate(published,language)}</span>
        </time>}
        {item.readers != null && (
          <span className="au-metrics" role="group" aria-label={w.stats}>
            <span><Icon name="eye" /><span className="sr-only">{w.readers} </span>{item.readers}</span>
            <span><Icon name="heart" /><span className="sr-only">{w.likes} </span>{item.likes}</span>
            <span><Icon name="comment" /><span className="sr-only">{w.comments} </span>{item.comments}</span>
          </span>
        )}
      </div>
    );
  } else if (item.status === "rejected") {
    meta = (
      <p className="reason">
        {w.reason} <Icon name="arrow" />
      </p>
    );
  } else {
    meta = (
      <div className="work-meta work-meta-text">
        {item.status === "draft" ? formatDate(bok?.updatedAt ?? item.updatedAt, language) : item.status === "pending_review" ? pending : item.status === "archived" ? w.support : item.status === "withdrawn" ? w.restore : ""}
      </div>
    );
  }
  return (
    <article className={`work-row status-${status}`}>
      <button type="button" className="thumb-link" aria-label={title} onClick={() => onOpen(item)}>
        {status === "draft" ? <span className="au-fragment" aria-hidden="true"><ItalicText text={(bok?.text || item.excerpt || "").slice(0,320)} /></span> : <Thumb id={item.id} title={title} image={bok?.art ?? coverOf?.(item.id) ?? undefined} />}
        {duration > 0 && <span className="au-length">{Math.floor(duration / 60)}:{String(duration % 60).padStart(2, "0")}</span>}
      </button>
      <div className="work-info">
        <button type="button" className="au-work-title" onClick={() => onOpen(item)}>
          <span className={`status ${status}`}>{statusLabel(item.status, w)}</span>
          <h3>{title}</h3>
        </button>
        {meta}
      </div>
      {onMenu && (
        <button type="button" className="icon-btn work-menu-trigger" aria-label={`${w.actions}: ${title}`} onClick={() => onMenu(item)}>
          <Icon name="more" />
        </button>
      )}
    </article>
  );
}

const filters: { id: AuthorBokStatusFilter; key: "all" | "drafts" | "published" | "review" | "rejected" | "withdrawn" | "archived" }[] = [
  { id: "all", key: "all" },
  { id: "draft", key: "drafts" },
  { id: "published", key: "published" },
  { id: "pending_review", key: "review" },
  { id: "rejected", key: "rejected" },
  { id: "withdrawn", key: "withdrawn" },
  { id: "archived", key: "archived" },
];

function Readership({w}: {w: CabinetWords}) {
  useCabinet();
  const data = audience();
  if (!data) return null;
  const {summary, followers} = data;
  return (
    <section className="au-overview" aria-label={w.stats}>
      <dl className="au-readers">
        <div><dt>{w.readerDetail}</dt><dd>{summary.readers}</dd></div>
        <div><dt>{w.weekReaders}</dt><dd>{summary.readersWeek}</dd></div>
      </dl>
      <dl className="au-reactions">
        <div><dt>{w.followers}</dt><dd>{followers}</dd></div>
        <div><dt>{w.likes}</dt><dd>{summary.likes}</dd></div>
        <div><dt>{w.comments}</dt><dd>{summary.comments}</dd></div>
      </dl>
    </section>
  );
}

export function Library({
  w,
  suspended,
  suspendedReason,
  refreshKey,
  onNew,
  onOpen,
  onMenu,
  onCounts,
  invitations,
  coverOf,
}: {
  w: CabinetWords;
  suspended: boolean;
  suspendedReason: string | null;
  refreshKey: number;
  onNew: () => void;
  onOpen: (item: AuthorBokSubmission) => void;
  onMenu: (item: AuthorBokSubmission) => void;
  onCounts?: (counts: AuthorBokSubmissionsPage["counts"]) => void;
  invitations?: ReactNode;
  /** A bok's cover as readers see it: its Series' first picture, or its artwork (`author-cabinet.tsx`). */
  coverOf?: (bokId: string) => string | null;
}) {
  // Covers, Series lengths and the five totals come from one read (`cabinet-data.ts`).
  useCabinet();
  const [page, setPage] = useState<AuthorBokSubmissionsPage | null>(null);
  const [filter, setFilter] = useState<AuthorBokStatusFilter>(() => {
    const status = new URLSearchParams(window.location.search).get("filter");
    return filters.find(({id}) => id === status)?.id ?? "all";
  });
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState(() => {
    try { return localStorage.getItem("boks-library-layout") === "list" ? "list" : "grid"; }
    catch { return "grid"; }
  });
  const changeLayout = (value: "list" | "grid") => {
    setLayout(value);
    try { localStorage.setItem("boks-library-layout", value); } catch { /* optional preference */ }
  };
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const onCountsRef = useLatest(onCounts);

  const load = useCallback(async (options: { filter: AuthorBokStatusFilter; query: string; append?: number }) => {
    const ticket = ++request.current;
    setLoading(true);
    setFailed(false);
    try {
      const next = await loadMyBokSubmissionsPage({
        status: options.filter,
        query: options.query,
        limit: pageSize,
        offset: options.append ?? 0,
      });
      if (ticket !== request.current) return;
      setPage((current) => (options.append && current ? { ...next, items: [...current.items, ...next.items] } : next));
      onCountsRef.current?.(next.counts);
    } catch {
      if (ticket === request.current) setFailed(true);
    } finally {
      if (ticket === request.current) setLoading(false);
    }
  }, [onCountsRef]);

  const filterRef = useLatest(filter);
  const queryRef = useLatest(query);

  useEffect(() => {
    void load({ filter: filterRef.current, query: queryRef.current.trim() });
  }, [refreshKey, load, filterRef, queryRef]);

  // Search waits for the author to stop typing.
  const firstQuery = useRef(true);
  useEffect(() => {
    if (firstQuery.current) {
      firstQuery.current = false;
      return;
    }
    const handle = window.setTimeout(() => void load({ filter: filterRef.current, query: query.trim() }), 300);
    return () => window.clearTimeout(handle);
  }, [query, load, filterRef]);

  function changeFilter(next: AuthorBokStatusFilter) {
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("filter");
    else url.searchParams.set("filter", next);
    window.history.replaceState(window.history.state, "", url.href);
    setFilter(next);
  }

  function choose(next: AuthorBokStatusFilter) {
    changeFilter(next);
    void load({ filter: next, query: query.trim() });
  }

  function clearAll() {
    setQuery("");
    changeFilter("all");
    void load({ filter: "all", query: "" });
  }

  const counts = page?.counts ?? emptyCounts;
  const empty = page !== null && counts.all === 0 && !failed;
  const items = page?.items ?? [];
  const left = Math.max(0, (page?.total ?? 0) - items.length);

  return (
    <main className="page library-page">
      <section className="cabinet-hero">
        <div className="page-head">
          <div>
            <p className="eyebrow">{w.author}</p>
            <h1>
              {w.cabinet}
              <span className="dot">.</span>
            </h1>
          </div>
          <button type="button" className="btn btn-red new-bok" aria-label={w.add} disabled={suspended} onClick={onNew}>
            <Icon name="plus" />
            <span className="desktop-label">{w.newShort}</span>
          </button>
        </div>
      </section>
      <Readership w={w} />
      <section className="library-body" data-layout={layout}>
        {suspended && (
          <aside className="notice">
            <strong>{w.noticeTitle}</strong>
            <p>{suspendedReason || w.noticeBody}</p>
          </aside>
        )}
        {!suspended && invitations}
        {empty && invitations ? null : empty ? (
          <section className="empty">
            <div className="empty-letter">b.</div>
            <h2>{w.emptyTitle}</h2>
            <p>{w.emptyBody}</p>
            {!suspended && (
              <button type="button" className="btn btn-red" onClick={onNew}>
                <Icon name="plus" />
                {w.add}
              </button>
            )}
          </section>
        ) : (
          <>
            <div className="au-library-tools">
            <nav className="filter-strip" aria-label={w.cabinet}>
              {counts.all && counts.published === counts.all && (filter === "all" || filter === "published")
                ? <span className="au-total">{w.published}<em>{counts.published}</em></span>
                : filters
                .filter((option) => option.id === "all" || counts[option.id] > 0 || filter === option.id)
                .map((option) => (
                  <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => choose(option.id)}>
                    {w[option.key]}
                    <em>{counts[option.id]}</em>
                  </button>
                ))}
            </nav>
            <div className="searchrow">
              <Icon name="search" />
              <input
                id="work-search"
                type="search"
                aria-label={w.search}
                placeholder={w.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="button" className="icon-btn clear-search" aria-label={w.clearSearch} hidden={!query} onClick={() => setQuery("")}>
                <Icon name="x" />
              </button>
              {query && <span className="search-count" aria-live="polite">{page?.total ?? ""}</span>}
            </div>
            <div className="au-layout" role="group" aria-label={w.cabinet}>
              <button type="button" title={w.libraryGrid} aria-label={w.libraryGrid} aria-pressed={layout==="grid"} onClick={() => changeLayout("grid")}>
                <LayoutGrid aria-hidden="true" strokeWidth={1.7} />
              </button>
              <button type="button" title={w.libraryList} aria-label={w.libraryList} aria-pressed={layout==="list"} onClick={() => changeLayout("list")}>
                <List aria-hidden="true" strokeWidth={1.7} />
              </button>
            </div></div>
            <div id="work-list" aria-busy={loading}>
              {failed ? (
                <div className="empty">
                  <h2>{w.loadError}</h2>
                  <button type="button" className="btn" style={{ marginTop: 24 }} onClick={() => void load({ filter, query: query.trim() })}>
                    {w.retry}
                  </button>
                </div>
              ) : page === null ? (
                <>
                  <p className="desk-note">{w.loading}</p>
                  <div className="skeleton" />
                  <div className="skeleton" />
                  <div className="skeleton" />
                </>
              ) : items.length ? (
                items.map((item) => <WorkRow key={item.id} item={item} w={w} coverOf={coverOf} onOpen={onOpen} onMenu={layout === "list" ? onMenu : undefined} />)
              ) : loading ? (
                <p className="desk-note">{w.loading}</p>
              ) : (
                <div className="empty">
                  <h2>{w.noMatch}</h2>
                  <p>{w.noMatchBody}</p>
                  <button type="button" className="btn btn-secondary" onClick={clearAll}>
                    {w.clear}
                  </button>
                </div>
              )}
            </div>
            <div className="list-foot">
              {left > 0 && !failed && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={() => void load({ filter, query: query.trim(), append: items.length })}
                >
                  {w.more} <Icon name="plus" />
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
