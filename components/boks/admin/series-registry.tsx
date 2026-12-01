"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
import { loadAdminSeries, loadAdminSeriesSections, saveAdminSeriesSectionOrder, setAdminSeriesState, type AdminSeries, type AdminSeriesSection } from "@/components/boks/supabase-browser-data";

const words = defineMessages(
  {
    title: "All Series",
    lead: "Every Boks Series, from one registry (docs/series-registry.md). Hide takes a Series off the shelf at once: its bok stays and reads as an ordinary text. Show puts it back. Readers see the change on their next page load.",
    loading: "Loading…",
    failed: "Could not load the Series.",
    search: "Title or author",
    all: "All",
    published: "On the shelf",
    hidden: "Hidden",
    link: "By link only",
    other: "Draft and withdrawn",
    draft: "Draft",
    withdrawn: "Withdrawn",
    hide: "Hide",
    show: "Show",
    sure: "Sure? Hide",
    saving: "Saving…",
    open: "Open",
    nothing: "Nothing matches.",
    minutes: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    scenes: (count: number) => `${count} pictures`,
    format: (version: number) => `format ${version}`,
    couldNot: "Could not change it. Try again.",
    orderTitle: "Sections on the shelf",
    orderLead: "From the top. Authors not placed yet go after the placed ones, in the order they published. Readers see a new order on their next page load.",
    up: "Up",
    down: "Down",
    saveOrder: "Save the order",
    saved: "Saved",
    notPlaced: "not placed",
    ended: "over",
    handMade: (count: number) => `${count} pieces in a set order`,
    halloween: "Halloween",
  },
  {
    ru: {
      title: "Все Series",
      lead: "Все Boks Series из одного реестра (docs/series-registry.md). «Скрыть» сразу убирает Series с полки: бок остаётся и читается как обычный текст. «Показать» возвращает. Читатели видят изменение при следующем открытии страницы.",
      loading: "Загрузка…",
      failed: "Не удалось загрузить Series.",
      search: "Название или автор",
      all: "Все",
      published: "На полке",
      hidden: "Скрыты",
      link: "Только по ссылке",
      other: "Черновики и снятые",
      draft: "Черновик",
      withdrawn: "Снята",
      hide: "Скрыть",
      show: "Показать",
      sure: "Точно скрыть?",
      saving: "Сохраняю…",
      open: "Открыть",
      nothing: "Ничего не нашлось.",
      minutes: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
      scenes: (count: number) => `${count} карт.`,
      format: (version: number) => `формат ${version}`,
      couldNot: "Не получилось. Попробуйте ещё раз.",
      orderTitle: "Разделы на полке",
      orderLead: "Сверху вниз. Авторы без места идут после расставленных, в порядке публикации. Читатели увидят новый порядок при следующем открытии страницы.",
      up: "Выше",
      down: "Ниже",
      saveOrder: "Сохранить порядок",
      saved: "Сохранено",
      notPlaced: "без места",
      ended: "закончился",
      handMade: (count: number) => `${count} ${count % 10 === 1 && count % 100 !== 11 ? "работа" : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? "работы" : "работ"} в заданном порядке`,
      halloween: "Хэллоуин",
    },
  }
);

type Filter = "all" | "published" | "hidden" | "link" | "other";

function matches(filter: Filter, row: AdminSeries) {
  if (filter === "all") return true;
  if (filter === "other") return row.state === "draft" || row.state === "withdrawn";
  return row.state === filter;
}

function faded(row: AdminSeries) {
  return row.state === "hidden" || row.state === "withdrawn";
}

function openPath(row: AdminSeries) {
  if (row.state === "published" && row.bokId) return `/b/${row.bokId}`;
  if (row.storage === "link-only") return `/l/${row.key}`;
  return row.bokId ? `/b/${row.bokId}` : null;
}

/** The shelf's sections, top first: move one, save the whole order. */
function SectionOrder() {
  const t = useMessages(words);
  const [sections, setSections] = useState<AdminSeriesSection[] | null>(null);
  const [changed, setChanged] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    let live = true;
    loadAdminSeriesSections().then((list) => live && setSections(list), () => live && setSections([]));
    return () => { live = false; };
  }, []);

  function move(index: number, by: -1 | 1) {
    setSections((current) => {
      if (!current) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item);
      return next;
    });
    setChanged(true);
    setState("idle");
  }

  async function save() {
    if (!sections) return;
    setState("saving");
    try {
      await saveAdminSeriesSectionOrder(sections.map((section) => section.id));
      setSections(sections.map((section, index) => ({ ...section, position: index })));
      setChanged(false);
      setState("saved");
    } catch {
      setState("failed");
    }
  }

  if (!sections || sections.length === 0) return null;
  const name = (section: AdminSeriesSection) =>
    section.author?.name ?? section.title ?? (section.id === "halloween" ? t.halloween : section.id);

  return (
    <div className="border-b border-[var(--border)] p-4">
      <h3 className="text-base font-semibold">{t.orderTitle}</h3>
      <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">{t.orderLead}</p>
      <ol className="mt-3 grid max-w-2xl gap-1">
        {sections.map((section, index) => (
          <li key={section.id} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2 py-1">
            <span className="w-6 text-right text-xs text-[var(--muted-foreground)]">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate">
              {name(section)}
              {section.author && <span className="ml-2 text-xs text-[var(--muted-foreground)]">@{section.author.handle}</span>}
              {section.storyIds && <span className="ml-2 text-xs text-[var(--muted-foreground)]">{t.handMade(section.storyIds.length)}</span>}
              {section.until && section.until <= today && <span className="ml-2 text-xs text-[var(--muted-foreground)]">· {t.ended}</span>}
              {!changed && section.position == null && <span className="ml-2 text-xs text-[var(--muted-foreground)]">· {t.notPlaced}</span>}
            </span>
            <Button type="button" size="icon" variant="ghost" aria-label={t.up} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp className="size-4" /></Button>
            <Button type="button" size="icon" variant="ghost" aria-label={t.down} disabled={index === sections.length - 1} onClick={() => move(index, 1)}><ArrowDown className="size-4" /></Button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <Button type="button" size="sm" disabled={!changed || state === "saving"} onClick={() => void save()}>
          {state === "saving" ? t.saving : t.saveOrder}
        </Button>
        {state === "saved" && <span className="text-sm text-[var(--muted-foreground)]">{t.saved}</span>}
        {state === "failed" && <span className="text-sm text-red-600">{t.couldNot}</span>}
      </div>
    </div>
  );
}

/** Studio -> All Series: the registry (`public.series`), Hide / Show, and the shelf's order. */
export function SeriesRegistryPanel() {
  const t = useMessages(words);
  const [rows, setRows] = useState<AdminSeries[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [asking, setAsking] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadAdminSeries().then((list) => live && setRows(list), () => live && setFailed(true));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!asking) return;
    const handle = window.setTimeout(() => setAsking(null), 4000);
    return () => window.clearTimeout(handle);
  }, [asking]);

  const counts = useMemo(() => {
    const all = rows ?? [];
    return {
      all: all.length,
      published: all.filter((row) => row.state === "published").length,
      hidden: all.filter((row) => row.state === "hidden").length,
      link: all.filter((row) => row.state === "link").length,
      other: all.filter((row) => row.state === "draft" || row.state === "withdrawn").length,
    } satisfies Record<Filter, number>;
  }, [rows]);

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const shown = (rows ?? []).filter((row) => matches(filter, row) && (!needle || `${row.title} ${row.author} ${row.handle ?? ""}`.toLowerCase().includes(needle)));
    const byAuthor = new Map<string, AdminSeries[]>();
    for (const row of shown) byAuthor.set(row.author, [...(byAuthor.get(row.author) ?? []), row]);
    return [...byAuthor.entries()].sort(([a], [b]) => a.localeCompare(b, "ru"));
  }, [rows, filter, query]);

  async function change(row: AdminSeries, state: "hidden" | "published") {
    if (state === "hidden" && asking !== row.id) { setAsking(row.id); return; }
    setAsking(null);
    setSaving(row.id);
    setError(null);
    try {
      await setAdminSeriesState(row.id, state);
      setRows((current) => (current ?? []).map((item) => (item.id === row.id ? { ...item, state, stateChangedAt: new Date().toISOString() } : item)));
    } catch {
      setError(row.id);
    } finally {
      setSaving(null);
    }
  }

  const stateName: Record<AdminSeries["state"], string> = { published: t.published, hidden: t.hidden, link: t.link, draft: t.draft, withdrawn: t.withdrawn };
  const filters: Filter[] = ["all", "published", "hidden", "link", "other"];

  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-[var(--border)] p-4">
        <h2 className="text-xl font-semibold tracking-normal">{t.title}</h2>
        <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">{t.lead}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-[var(--border)] px-2 py-1">
            <Search className="size-4 text-[var(--muted-foreground)]" />
            <input className="w-full bg-transparent text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} aria-label={t.search} />
          </label>
          {filters.map((name) => (
            <Button key={name} type="button" size="sm" variant={filter === name ? "default" : "outline"} onClick={() => setFilter(name)} aria-pressed={filter === name}>
              {t[name]} · {counts[name]}
            </Button>
          ))}
        </div>
      </div>
      <SectionOrder />
      {failed && <p className="p-4 text-sm">{t.failed}</p>}
      {!failed && !rows && <p className="p-4 text-sm text-[var(--muted-foreground)]">{t.loading}</p>}
      {rows && groups.length === 0 && <p className="p-4 text-sm text-[var(--muted-foreground)]">{t.nothing}</p>}
      {groups.map(([author, list]) => (
        <div key={author} className="border-b border-[var(--border)] p-4 last:border-b-0">
          <h3 className="text-base font-semibold">
            {author}
            {list[0]?.handle && <span className="ml-2 text-sm font-normal text-[var(--muted-foreground)]">@{list[0].handle}</span>}
          </h3>
          <ul className="mt-2 grid gap-2">
            {list.map((row) => {
              const path = openPath(row);
              return (
                <li key={row.id} className="grid grid-cols-[44px_1fr_auto] items-center gap-3 rounded-lg border border-[var(--border)] p-2">
                  <span className={`block aspect-[9/16] w-11 overflow-hidden rounded bg-[var(--muted)] ${faded(row) ? "opacity-50" : ""}`}>
                    {row.cover && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.cover} alt="" loading="lazy" className="size-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                    )}
                  </span>
                  <div className={`min-w-0 ${faded(row) ? "opacity-60" : ""}`}>
                    <div className="truncate font-medium">{row.title}</div>
                    <div className="flex flex-wrap gap-x-3 text-xs text-[var(--muted-foreground)]">
                      <span className="font-medium text-[var(--foreground)]">{stateName[row.state]}</span>
                      {row.seconds != null && <span>{t.minutes(row.seconds)}</span>}
                      {row.scenes != null && <span>{t.scenes(row.scenes)}</span>}
                      <span>{row.language}</span>
                      <span>{t.format(row.formatVersion)}</span>
                      {row.premieredOn && <span>{row.premieredOn}</span>}
                    </div>
                    {error === row.id && <p className="text-xs text-red-600">{t.couldNot}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {path && (
                      <a className="author-account-link inline-flex items-center gap-1 text-xs" href={path} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="size-3" /> {t.open}
                      </a>
                    )}
                    {row.state === "published" && (
                      <Button type="button" size="sm" variant={asking === row.id ? "destructive" : "outline"} disabled={saving === row.id} onClick={() => void change(row, "hidden")}>
                        <EyeOff className="size-4" /> {saving === row.id ? t.saving : asking === row.id ? t.sure : t.hide}
                      </Button>
                    )}
                    {row.state === "hidden" && (
                      <Button type="button" size="sm" variant="outline" disabled={saving === row.id} onClick={() => void change(row, "published")}>
                        <Eye className="size-4" /> {saving === row.id ? t.saving : t.show}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
