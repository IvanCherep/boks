"use client";

import { useEffect, useMemo, useState } from "react";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import {
  cardCoverPath,
  cardPageSize,
  cardPath,
  materialDisplay,
  materialSearchText,
  normalizeSearch,
  type AuthorCardMaterials,
  type CardMaterial,
} from "@/lib/boks/author-card/model";
import { cardWords } from "./words";

/**
 * Every material of an author's визитка, `/@<handle>/card/materials`
 * (design: `card/library.html`): search, a label and a year to narrow by,
 * fifty at a time. One author's list, read whole (at most 300 entries), so
 * the search runs on the page. The filters stay in the address.
 */

function readFilters() {
  if (typeof window === "undefined") return { q: "", label: "", year: "" };
  const params = new URLSearchParams(window.location.search);
  return { q: params.get("q") ?? "", label: params.get("label") ?? "", year: params.get("year") ?? "" };
}

export function AuthorCardMaterialsPage({ data, pinned = null }: { data: AuthorCardMaterials | null; pinned?: string | null }) {
  const w = useMessages(cardWords);
  const language = useUiLanguage();
  const [filters, setFilters] = useState({ q: "", label: "", year: "" });
  const [shown, setShown] = useState(cardPageSize);

  useEffect(() => {
    const timer = window.setTimeout(() => setFilters(readFilters()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const materials = useMemo(() => data?.materials ?? [], [data]);
  const searchTexts = useMemo(() => materials.map(materialSearchText), [materials]);
  const labels = useMemo(
    () => [...new Set(materials.map((item) => item.label).filter((label): label is string => Boolean(label)))].sort((a, b) => a.localeCompare(b, language)),
    [materials, language]
  );
  const years = useMemo(() => [...new Set(materials.map((item) => item.date?.slice(0, 4)).filter((year): year is string => Boolean(year)))].sort().reverse(), [materials]);

  if (!data) {
    return (
      <div className="bxc bxc--paper">
        <main className="bxc-missing">
          <p>{w.notFound}</p>
          <a href="/">{w.notFoundLink}</a>
        </main>
      </div>
    );
  }

  const tokens = normalizeSearch(filters.q).split(/\s+/).filter(Boolean);
  const label = labels.includes(filters.label) ? filters.label : "";
  const year = years.includes(filters.year) ? filters.year : "";
  const filtering = Boolean(tokens.length || label || year);
  const matches = materials.filter(
    (item, index) => (!label || item.label === label) && (!year || item.date?.startsWith(year)) && tokens.every((token) => searchTexts[index].includes(token))
  );
  const name = data.name ? authorNameIn(language, data.name) : `@${data.handle}`;
  const photo = authorPhotoPath(data.handle, data.photoVersion, "s");
  const showTools = materials.length >= 8 || filtering;

  const change = (next: Partial<typeof filters>) => {
    const value = { ...filters, ...next };
    setFilters(value);
    setShown(cardPageSize);
    const address = new URL(window.location.href);
    for (const [key, item] of Object.entries(value)) {
      if (item) address.searchParams.set(key, item);
      else address.searchParams.delete(key);
    }
    window.history.replaceState(window.history.state, "", address);
  };

  return (
    <div className="bxc bxc--paper">
      <header className="bxc-bar bxc-bar--paper">
        <a className="bxc-back bxc-back--words" href={cardPath(data.handle, pinned)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
          <span>{w.toCard}</span>
        </a>
        <a className="bxc-wordmark" href="/" aria-label={w.home} draggable={false} />
      </header>
      <main className="bxc-library">
        <header className="bxc-mast">
          <a className="bxc-mast__author" href={cardPath(data.handle, pinned)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photo ? <img src={photo} alt="" width={32} height={32} /> : null}
            {name}
          </a>
          <h1>{w.materials}</h1>
        </header>
        <section aria-label={w.materials}>
          {(showTools || materials.length > 0) && (
            <div className="bxc-controls">
              {showTools && (
                <form className="bxc-filters" role="search" aria-label={w.search} onSubmit={(event) => event.preventDefault()}>
                  <div className="bxc-search">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                      <circle cx="8.4" cy="8.4" r="5.9" />
                      <path d="m13 13 4 4" />
                    </svg>
                    <input type="search" value={filters.q} placeholder={w.search} aria-label={w.search} autoComplete="off" onChange={(event) => change({ q: event.target.value })} />
                    {filters.q && (
                      <button type="button" className="bxc-search__clear" aria-label={w.clear} onClick={() => change({ q: "" })}>
                        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                          <path d="m4 4 8 8m0-8-8 8" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {(labels.length > 1 || years.length > 1) && (
                    <div className="bxc-selects">
                      {labels.length > 1 && (
                        <select value={label} aria-label={w.labelField} onChange={(event) => change({ label: event.target.value })}>
                          <option value="">{w.allLabels}</option>
                          {labels.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      )}
                      {years.length > 1 && (
                        <select value={year} aria-label={w.yearField} onChange={(event) => change({ year: event.target.value })}>
                          <option value="">{w.allYears}</option>
                          {years.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </form>
              )}
              <div className="bxc-results">
                {materials.length > 0 && (
                  <p className="bxc-results__count" role="status">
                    {w.count(language, matches.length)}
                  </p>
                )}
                {(label || year) && (
                  <button type="button" className="bxc-results__reset" onClick={() => change({ label: "", year: "" })}>
                    {w.reset}
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="bxc-shelf">
            {matches.slice(0, shown).map((item) => (
              <MaterialEntry key={item.id} item={item} language={language} />
            ))}
          </div>
          {matches.length === 0 && <p className="bxc-empty">{filtering ? w.noResults : w.empty}</p>}
          {matches.length > shown && (
            <button type="button" className="bxc-more" onClick={() => setShown((value) => value + cardPageSize)}>
              {w.more}
            </button>
          )}
        </section>
      </main>
    </div>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** One material: its cover (or letters on a tint), label and date, title, description, who wrote it and where. */
export function MaterialEntry({ item, language, preview = false }: { item: CardMaterial; language: string; preview?: boolean }) {
  const shown = materialDisplay(item, language);
  const cover = cardCoverPath(item);
  const body = (
    <>
      <span className={`bxc-entry__cover bxc-tone-${shown.tone}`} aria-hidden="true">
        <span className="bxc-entry__initials">{shown.initials}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover ? <img src={cover} alt="" loading="lazy" decoding="async" draggable={false} /> : null}
      </span>
      <span className="bxc-entry__copy">
        {shown.meta && (
          <span className="bxc-entry__eyebrow">
            {item.label ? <span>{item.label}</span> : null}
            {shown.dateLabel ? <time dateTime={item.date ?? undefined}>{shown.dateLabel}</time> : null}
          </span>
        )}
        <span className="bxc-entry__title">{item.title}</span>
        {item.description ? <span className="bxc-entry__description">{item.description}</span> : null}
        {shown.credit ? <span className="bxc-entry__credit">{shown.credit}</span> : null}
      </span>
    </>
  );
  return (
    <article className="bxc-entry">
      {preview ? (
        <div className="bxc-entry__link">{body}</div>
      ) : (
        <a className="bxc-entry__link" href={item.url} target="_blank" rel="noopener noreferrer">
          {body}
        </a>
      )}
      {item.links.length > 0 && (
        <div className="bxc-entry__editions">
          {item.links.map((link) =>
            preview ? (
              <span key={link.url}>{link.label || hostOf(link.url)}</span>
            ) : (
              <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label || hostOf(link.url)}
              </a>
            )
          )}
        </div>
      )}
    </article>
  );
}
