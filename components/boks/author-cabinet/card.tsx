"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { readableBoksError } from "@/lib/boks/errors";
import { copyText } from "@/lib/boks/copy-text";
import { cardShareUrl } from "@/lib/boks/share-link";
import {
  cardChannelsLimit,
  cardCoverPath,
  cardPageSize,
  cardPath,
  cardPicksLimit,
  channelHref,
  linkKey,
  materialDisplay,
  materialSearchText,
  materialSource,
  networkOf,
  normalizeSearch,
  webAddress,
  type CardChannel,
  type CardMaterial,
  type CardNetwork,
} from "@/lib/boks/author-card/model";
import { parseLinkList } from "@/lib/boks/author-card/link-list";
import { knownCardDesign } from "@/lib/boks/author-card/designs";
import { ChannelIcon, channelName } from "@/components/boks/author-card/card-ui";
import {
  addMyCardLinks,
  loadMyCard,
  prepareCardCover,
  removeMyCardItem,
  restoreMyCardItem,
  saveMyCardChannel,
  saveMyCardDesign,
  saveMyCardMaterial,
  saveMyCardOrder,
  setMyCardPick,
  type ChannelDraft,
  type CoverChange,
  type MaterialDraft,
  type MyCard,
} from "@/components/boks/author-card/data";
import { cardEditorWords, type CardEditorWords } from "./card-words";
import type { CardPerson } from "@/components/boks/author-card/print";
import { DesignGallery, DesignStrip, DesignTryOn, useCardPerson } from "./card-designs";
import { startRowDrag } from "./row-drag";
import { Icon, Sheet, Topbar } from "./ui";

/**
 * "My card" in the author cabinet (2026-12-17): the визитка's links and
 * materials (`docs/author-card.md`). One list screen, three forms, and the
 * card's look (`card-designs.tsx`), as hash views like "Books"; the card
 * itself is the public page `/@handle/card`.
 * Every rule is the database's (`20261217100000_boks_author_cards.sql`);
 * this screen only says it earlier.
 */

export type CardView = "card" | "card-channel" | "card-material" | "card-paste" | "card-designs" | `card-design/${string}`;
const cardViews = new Set<string>(["card", "card-channel", "card-material", "card-paste", "card-designs"]);
const triedDesign = (view: string) => (view.startsWith("card-design/") ? knownCardDesign(view.slice("card-design/".length)) : null);
export const isCardView = (view: string): view is CardView => cardViews.has(view) || Boolean(triedDesign(view));

/** How a design screen is left: by history when the cabinet opened it, so no step is left behind. */
type DesignStep = { cardBack?: boolean; cardDepth?: number };
const designStep = () => (window.history.state ?? {}) as DesignStep;
export type CardMove = { replace?: boolean; state?: DesignStep; keepScroll?: boolean };

/** Which entry a form edits; kept for this tab only, like the books form. Null: a new one. */
let editing: string | null = null;

/** The line in the cabinet's library that leads here. */
export function CardEntry({ onOpen }: { onOpen: () => void }) {
  const w = useMessages(cardEditorWords);
  return (
    <button type="button" className="draft-strip amp-strip cde-entry" onClick={onOpen}>
      <span className="draft-icon cde-entry__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <rect x="3" y="6" width="18" height="12" rx="1.5" />
          <path d="M7 10.5h6M7 13.5h4" />
          <circle cx="17" cy="14" r="1.6" />
        </svg>
      </span>
      <span>
        <strong>{w.entryTitle}</strong>
        <small>{w.entryHint}</small>
      </span>
      <span className="draft-continue">
        <Icon name="arrow" />
      </span>
    </button>
  );
}

/** What the author types as an address: "t.me/name" works as well as "https://t.me/name". */
function withScheme(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`;
}

const arrows = {
  up: "M12 19V5m-6 6 6-6 6 6",
  down: "M12 5v14m-6-6 6 6 6-6",
  top: "M5 4h14M12 20V9m-6 6 6-6 6 6",
};

function Arrow({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Star({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={on ? "is-on" : undefined}>
      <path d="m12 3.5 2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.95 6.75 19.7l1-5.85L3.5 9.7l5.9-.9Z" />
    </svg>
  );
}

function Pencil() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4" />
    </svg>
  );
}

/** A material's square: its cover, else its source's letters on one of five paper tones. */
function MaterialThumb({
  material,
  preview,
}: {
  material: Pick<CardMaterial, "id" | "cover" | "label" | "date" | "person" | "source" | "url" | "title">;
  preview?: string | null;
}) {
  const language = useUiLanguage();
  const src = preview ?? (material.cover ? cardCoverPath(material) : null);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="cde-thumb" src={src} alt="" width={48} height={48} loading="lazy" decoding="async" />;
  }
  const display = materialDisplay(material, language);
  return (
    <span className={`cde-thumb cde-thumb--tone-${display.tone}`} aria-hidden="true">
      {display.initials}
    </span>
  );
}

type Removed = { kind: "channel" | "material"; id: string; title: string };

export function AuthorCardEditor({ view, go, toast }: { view: CardView; go: (next: "library" | CardView, move?: CardMove) => void; toast: (text: string) => void }) {
  const w = useMessages(cardEditorWords);
  const language = useUiLanguage();
  const [data, setData] = useState<MyCard | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  // A message shown while the undo strip is up lifts the strip above it.
  const [raised, setRaised] = useState(false);
  const raisedTimer = useRef<number | null>(null);
  const say = (text: string) => {
    toast(text);
    setRaised(true);
    if (raisedTimer.current) window.clearTimeout(raisedTimer.current);
    raisedTimer.current = window.setTimeout(() => setRaised(false), 3300);
  };

  const fetchCard = useCallback(
    () =>
      loadMyCard().then(
        (answer) => {
          setData(answer);
          setFailed(null);
        },
        (error) => setFailed(readableBoksError(error, w.loadFailed)),
      ),
    [w.loadFailed],
  );
  useEffect(() => {
    void fetchCard();
  }, [fetchCard]);

  // The undo strip stays a while, then goes: the entry stays restorable for a week on the server.
  useEffect(() => {
    if (!removed) return;
    const timer = window.setTimeout(() => setRemoved(null), 9000);
    return () => window.clearTimeout(timer);
  }, [removed]);

  const update = (patch: Partial<MyCard>) => setData((current) => (current ? { ...current, ...patch } : current));

  async function remove(kind: "channel" | "material", id: string, title: string) {
    await removeMyCardItem(kind, id);
    setData((current) =>
      current
        ? kind === "channel"
          ? {
              ...current,
              channels: current.channels.filter((item) => item.id !== id),
            }
          : {
              ...current,
              materials: current.materials.filter((item) => item.id !== id),
            }
        : current,
    );
    setRemoved({ kind, id, title });
  }

  async function restore() {
    if (!removed) return;
    const item = removed;
    setRemoved(null);
    try {
      await restoreMyCardItem(item.kind, item.id);
      await fetchCard();
      toast(w.restored);
    } catch (error) {
      toast(readableBoksError(error, w.restoreFailed));
    }
  }

  const undoStrip = removed ? (
    <div className={`cde-undo${raised ? " is-raised" : ""}`} role="status">
      <span>
        {w.removed}: <b>{removed.title}</b>
      </span>
      <button type="button" onClick={() => void restore()}>
        <Icon name="undo" /> {w.undo}
      </button>
      <button type="button" className="cde-undo__close" aria-label={w.close} onClick={() => setRemoved(null)}>
        <Icon name="x" />
      </button>
    </div>
  ) : null;

  const person = useCardPerson(data);
  const tried = triedDesign(view);
  // What lies under the try-on: the screen it was opened from, still in place.
  const [base, setBase] = useState<"card" | "card-designs">("card");
  if ((view === "card" || view === "card-designs") && base !== view) setBase(view);
  const screen = tried ? base : view;
  function openDesign(id: string) {
    // From "My card" one step leads back to it, from the gallery opened there two.
    const depth = view === "card" ? 1 : designStep().cardDepth ? 2 : undefined;
    go(`card-design/${id}`, { state: { cardBack: true, cardDepth: depth }, keepScroll: true });
  }
  function leaveDesign(to: "card" | "card-designs") {
    if (designStep().cardBack) window.history.back();
    else go(to, { replace: true });
  }
  async function chooseDesign(id: string) {
    if (!data) return;
    const saved = await saveMyCardDesign(data.spaceId, id);
    update(saved);
    toast(w.designSaved);
    const depth = designStep().cardDepth;
    if (depth) window.history.go(-depth);
    else go("card", { replace: true });
  }

  if (data && view === "card-channel") {
    const channel = editing ? (data.channels.find((item) => item.id === editing) ?? null) : null;
    return (
      <ChannelForm
        key={channel?.id ?? "new"}
        w={w}
        data={data}
        channel={channel}
        onBack={() => go("card")}
        onSaved={(saved, spaceId) => {
          update({
            spaceId,
            channels: channel ? data.channels.map((item) => (item.id === saved.id ? saved : item)) : [...data.channels, saved],
          });
          toast(w.saved);
          go("card");
        }}
        onRemove={async (item) => {
          await remove("channel", item.id, fallbackTitle(item, language));
          go("card");
        }}
      />
    );
  }
  if (data && view === "card-material") {
    const material = editing ? (data.materials.find((item) => item.id === editing) ?? null) : null;
    return (
      <MaterialForm
        key={material?.id ?? "new"}
        w={w}
        data={data}
        material={material}
        onBack={() => go("card")}
        onSaved={(saved, spaceId) => {
          update({
            spaceId,
            materials: material ? data.materials.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...data.materials],
          });
          toast(w.saved);
          go("card");
        }}
        onRemove={async (item) => {
          await remove("material", item.id, item.title);
          go("card");
        }}
      />
    );
  }
  if (data && view === "card-paste") {
    return (
      <PasteList
        w={w}
        data={data}
        onBack={() => go("card")}
        onAdded={(next, added, skipped) => {
          setData(next);
          toast(w.added(added, skipped));
          go("card");
        }}
      />
    );
  }

  const tryOn = data?.canEdit && tried ? (
    <DesignTryOn
      data={data}
      id={tried.id}
      w={w}
      onTurn={(id) => go(`card-design/${id}`, { replace: true, state: designStep(), keepScroll: true })}
      onBack={() => leaveDesign(base)}
      onChoose={chooseDesign}
    />
  ) : null;

  if (data?.canEdit && screen === "card-designs") {
    return (
      <>
        <DesignGallery data={data} person={person} w={w} onOpen={openDesign} onBack={() => leaveDesign("card")} />
        {tryOn}
      </>
    );
  }

  return (
    <>
    <CardHome
      w={w}
      data={data}
      person={person}
      onDesign={openDesign}
      onDesigns={() => go("card-designs", { state: { cardBack: true, cardDepth: 1 } })}
      failed={failed}
      onRetry={() => {
        setFailed(null);
        void fetchCard();
      }}
      onEdit={(kind, id) => {
        editing = id;
        go(kind === "channel" ? "card-channel" : "card-material");
      }}
      onPaste={() => go("card-paste")}
      onChange={update}
      toast={say}
      undo={undoStrip}
    />
    {tryOn}
    </>
  );
}

// ------------------------------------------------------------------ the list screen

function CardHome({
  w,
  data,
  person,
  onDesign,
  onDesigns,
  failed,
  onRetry,
  onEdit,
  onPaste,
  onChange,
  toast,
  undo,
}: {
  w: CardEditorWords;
  data: MyCard | null;
  person: CardPerson;
  onDesign: (id: string) => void;
  onDesigns: () => void;
  failed: string | null;
  onRetry: () => void;
  onEdit: (kind: "channel" | "material", id: string | null) => void;
  onPaste: () => void;
  onChange: (patch: Partial<MyCard>) => void;
  toast: (text: string) => void;
  undo: ReactNode;
}) {
  const language = useUiLanguage();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(cardPageSize);
  const [ordering, setOrdering] = useState(false);
  const [moved, setMoved] = useState("");
  const [busy, setBusy] = useState(false);

  const materials = useMemo(() => data?.materials ?? [], [data]);
  const channels = data?.channels ?? [];
  const found = useMemo(() => {
    const needle = normalizeSearch(query);
    return needle ? materials.filter((item) => materialSearchText(item).includes(needle)) : materials;
  }, [materials, query]);
  const picks = materials.filter((item) => item.onCard).length;
  const live = data?.status === "published" && Boolean(data.handle);

  async function copy() {
    if (!data?.handle) return;
    const address = cardShareUrl(data.handle, window.location.origin);
    toast((await copyText(address)) ? w.copied : `${w.copyFailed} ${address}`);
  }

  async function move(kind: "channel" | "material", from: number, to: number) {
    if (!data?.spaceId || busy) return;
    const list: { id: string }[] = kind === "channel" ? [...channels] : [...materials];
    if (to < 0 || to >= list.length || from === to) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    const before = kind === "channel" ? channels : materials;
    onChange(kind === "channel" ? { channels: list as CardChannel[] } : { materials: list as CardMaterial[] });
    setBusy(true);
    try {
      await saveMyCardOrder(
        data.spaceId,
        kind,
        list.map((item) => item.id),
      );
    } catch (error) {
      onChange(kind === "channel" ? { channels: before as CardChannel[] } : { materials: before as CardMaterial[] });
      toast(readableBoksError(error, w.orderFailed));
    } finally {
      setBusy(false);
    }
  }

  /** The handle of a row: drag it, or move the row with the arrow keys, Home and End. */
  const handle = (kind: "channel" | "material", id: string, title: string, index: number, last: number) => (
    <button
      type="button"
      className="cde-handle"
      data-handle={id}
      aria-label={w.dragRow(title)}
      title={w.dragHint}
      onPointerDown={(event) => { if (!busy) startRowDrag(event, (from, to) => void move(kind, from, to)); }}
      onKeyDown={(event) => {
        const to = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: last }[event.key];
        if (to === undefined || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        if (busy || to < 0 || to > last || to === index) return;
        void move(kind, index, to);
        setMoved(w.movedTo(title, to + 1, last + 1));
        window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus());
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {[6, 12, 18].map((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
      </svg>
    </button>
  );

  async function togglePick(material: CardMaterial) {
    if (busy) return;
    const next = !material.onCard;
    if (next && picks >= cardPicksLimit) {
      toast(w.picksFull);
      return;
    }
    const swap = (value: CardMaterial) =>
      onChange({
        materials: materials.map((item) => (item.id === value.id ? value : item)),
      });
    swap({ ...material, onCard: next });
    setBusy(true);
    try {
      const saved = await setMyCardPick(material.id, next);
      if (saved) swap(saved);
    } catch (error) {
      swap(material);
      toast(readableBoksError(error, w.saveFailed));
    } finally {
      setBusy(false);
    }
  }

  const heading = (
    <header className="pe-heading cde-heading">
      <h1>
        {w.title}
        <span className="dot">.</span>
      </h1>
      <p>{w.intro}</p>
    </header>
  );

  if (!data) {
    return (
      <main className="page pe-page cde-page">
        {heading}
        {failed ? (
          <div className="pe-error" role="alert">
            <strong>{failed}</strong>
            <p>
              <button type="button" className="pe-photo-link" onClick={onRetry}>
                {w.retry}
              </button>
            </p>
          </div>
        ) : (
          <p className="pe-form-note">{w.loading}</p>
        )}
      </main>
    );
  }

  if (!data.canEdit) {
    return (
      <main className="page pe-page cde-page">
        {heading}
        <p className="bks-empty">{w.notYet}</p>
      </main>
    );
  }

  const visible = ordering ? materials : found.slice(0, shown);
  return (
    <main className="page pe-page cde-page">
      <header className="pe-heading cde-heading">
        <h1>
          {w.title}
          <span className="dot">.</span>
        </h1>
        {live && data.handle ? (
        <div className="cde-actions">
            <a className="btn cde-open" href={cardPath(data.handle)} target="_blank" rel="noopener noreferrer">
              <Icon name="eye" /> {w.open}
            </a>
            <button type="button" className="btn btn-secondary cde-copy" onClick={() => void copy()}>
              <Icon name="link" /> <span className="cde-copy__long">{w.copy}</span>
              <span className="cde-copy__short">{w.copyShort}</span>
            </button>
        </div>
        ) : null}
        {channels.length + materials.length === 0 ? <p>{w.intro}</p> : null}
      </header>
      {data.handle && !live ? <p className="bks-state cde-closed">{w.closedPage}</p> : null}

      <DesignStrip data={data} person={person} w={w} onOpen={onDesign} onAll={onDesigns} />

      <section className="cde-section" aria-labelledby="cde-channels">
        <div className="cde-section__head">
          <h2 id="cde-channels">
            {w.channels} <span className="cde-count">{channels.length}</span>
          </h2>
          <div className="cde-section__tools">
            {channels.length < cardChannelsLimit && (
              <button type="button" className="cde-add" onClick={() => onEdit("channel", null)}>
                <Icon name="plus" /> <span className="cde-add__long">{w.addChannel}</span>
                <span className="cde-add__short">{w.addShort}</span>
              </button>
            )}
          </div>
        </div>
        {channels.length === 0 ? (
          <p className="cde-empty">{w.noChannels}</p>
        ) : (
          <ol className="cde-list">
            {channels.map((channel, index) => (
              <li key={channel.id} className="cde-row cde-row--channel">
                {channels.length > 1 ? handle("channel", channel.id, channelName(channel, language, channel.url), index, channels.length - 1) : null}
                <button type="button" className="cde-row__main" onClick={() => onEdit("channel", channel.id)}>
                  <ChannelIcon network={channel.network} />
                  <span className="cde-row__text">
                    <strong>{channelName(channel, language, channel.url)}</strong>
                    <small>{channel.url.replace(/^https?:\/\/(www\.)?/, "")}</small>
                  </span>
                  <Pencil />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="cde-section" aria-labelledby="cde-materials">
        <div className="cde-section__head">
          <h2 id="cde-materials">
            {w.materials} <span className="cde-count">{materials.length}</span>
          </h2>
          <div className="cde-section__tools">
            {materials.length > 1 && !query && (
              <button
                type="button"
                className="cde-quiet"
                aria-pressed={ordering}
                onClick={() => setOrdering(!ordering)}
              >
                {ordering ? w.orderDone : w.order}
              </button>
            )}
            {!ordering && (
              <button type="button" className="cde-add" onClick={() => onEdit("material", null)}>
                <Icon name="plus" /> <span className="cde-add__long">{w.addMaterial}</span>
                <span className="cde-add__short">{w.addShort}</span>
              </button>
            )}
          </div>
        </div>
        {!ordering && (
          <div className="cde-tools">
            {materials.length > 0 && (
              <label className="cde-search">
                <Icon name="search" />
                <input
                  type="search"
                  value={query}
                  placeholder={w.search}
                  aria-label={w.search}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setShown(cardPageSize);
                  }}
                />
                {query && (
                  <button type="button" aria-label={w.clear} onClick={() => setQuery("")}>
                    <Icon name="x" />
                  </button>
                )}
              </label>
            )}
            <button type="button" className="cde-quiet cde-paste" onClick={onPaste}>
              <Icon name="file" /> {w.paste}
            </button>
          </div>
        )}
        {materials.length > 0 && <p className="cde-hint">{w.picksHint(picks)}</p>}
        {materials.length === 0 ? (
          <p className="cde-empty">{w.noMaterials}</p>
        ) : found.length === 0 ? (
          <p className="cde-empty">{w.noResults}</p>
        ) : (
          <ol className="cde-list">
            {visible.map((material) => {
              const index = materials.indexOf(material);
              const display = materialDisplay(material, language);
              const meta = [material.label, materialSource(material)].filter(Boolean).join(" · ");
              return (
                <li key={material.id} className={`cde-row cde-row--material${material.onCard ? " is-picked" : ""}`}>
                  {!ordering && !query && materials.length > 1 ? handle("material", material.id, material.title, index, materials.length - 1) : null}
                  <button type="button" className="cde-row__main" disabled={ordering} onClick={() => onEdit("material", material.id)}>
                    <MaterialThumb material={material} />
                    <span className="cde-row__text">
                      <strong>{material.title}</strong>
                      <small>{meta}</small>
                    </span>
                  </button>
                  {ordering ? (
                    <span className="cde-row__tools">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${w.up}: ${material.title}`}
                        disabled={busy || index === 0}
                        onClick={() => void move("material", index, 0)}
                        title={w.up}
                      >
                        <Arrow path={arrows.top} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${w.up}: ${material.title}`}
                        disabled={busy || index === 0}
                        onClick={() => void move("material", index, index - 1)}
                      >
                        <Arrow path={arrows.up} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${w.down}: ${material.title}`}
                        disabled={busy || index === materials.length - 1}
                        onClick={() => void move("material", index, index + 1)}
                      >
                        <Arrow path={arrows.down} />
                      </button>
                    </span>
                  ) : (
                    <>
                      <span className="cde-date">{display.dateLabel}</span>
                      <button
                        type="button"
                        className="icon-btn cde-star"
                        aria-pressed={material.onCard}
                        aria-label={`${material.onCard ? w.unpick : w.pick}: ${material.title}`}
                        title={material.onCard ? w.onCard : w.pick}
                        disabled={busy}
                        onClick={() => void togglePick(material)}
                      >
                        <Star on={material.onCard} />
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {!ordering && found.length > shown && (
          <button type="button" className="btn btn-secondary cde-more" onClick={() => setShown((value) => value + cardPageSize)}>
            {w.more}
          </button>
        )}
      </section>
      <p className="cdd-sr" role="status">{moved}</p>
      {undo}
    </main>
  );
}

// ------------------------------------------------------------------ a channel

function ChannelForm({
  w,
  data,
  channel,
  onBack,
  onSaved,
  onRemove,
}: {
  w: CardEditorWords;
  data: MyCard;
  channel: CardChannel | null;
  onBack: () => void;
  onSaved: (channel: CardChannel, spaceId: string | null) => void;
  onRemove: (channel: CardChannel) => Promise<void>;
}) {
  const language = useUiLanguage();
  const initial = useMemo(() => ({ url: channel?.url ?? "", label: channel?.label ?? "" }), [channel]);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"leave" | null>(null);

  const url = withScheme(draft.url);
  const network: CardNetwork = url ? networkOf(url) : "web";
  const valid = Boolean(url && webAddress(url));
  const opens = valid && Boolean(channelHref({ network, url }));
  const duplicate = valid && data.channels.some((item) => item.id !== channel?.id && linkKey(item.url) === linkKey(url));
  const fallback = channelName({ network, url, label: null }, language, url || "…");
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const ready = valid && opens && !duplicate;

  async function save() {
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      const draftToSave: ChannelDraft = {
        id: channel?.id,
        version: channel?.version,
        network,
        url,
        label: draft.label.trim(),
      };
      const answer = await saveMyCardChannel(data.spaceId, draftToSave);
      if (!answer.channel) throw new Error(w.saveFailed);
      onSaved(answer.channel, answer.spaceId);
    } catch (problem) {
      setError(readableBoksError(problem, w.saveFailed));
      setSaving(false);
    }
  }

  async function remove() {
    if (!channel) return;
    setSaving(true);
    try {
      await onRemove(channel);
    } catch (problem) {
      setError(readableBoksError(problem, w.removeFailed));
      setSaving(false);
    }
  }

  const back = () => (dirty ? setSheet("leave") : onBack());
  return (
    <main className="page pe-page cde-page cde-form">
      <Topbar title={w.title} backLabel={w.back} languageLabel={w.language} onBack={back} />
      <header className="pe-heading">
        <h1>{channel ? fallbackTitle(channel, language) : w.newChannel}</h1>
      </header>
      <form
        className="cde-form-body"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="bks-fields cde-fields">
          <label className="pe-field" htmlFor="cde-channel-url">
            <span>
              <strong>{w.channelUrl}</strong>
            </span>
            <span className="cde-url">
              <ChannelIcon network={network} />
              <input
                id="cde-channel-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                value={draft.url}
                maxLength={2000}
                placeholder="https://t.me/…"
                disabled={saving}
                aria-invalid={Boolean(draft.url.trim()) && !ready}
                aria-describedby="cde-channel-url-note"
                onChange={(event) => setDraft({ ...draft, url: event.target.value })}
              />
            </span>
          </label>
          <p className="pe-form-note" id="cde-channel-url-note">
            {!draft.url.trim() ? (
              w.channelUrlHint
            ) : !valid ? (
              <span className="pe-field-error">{w.badUrl}</span>
            ) : !opens ? (
              <span className="pe-field-error">{w.badNetworkUrl}</span>
            ) : duplicate ? (
              <span className="pe-field-error">{readableBoksError({ message: "This link is already on the card." }, w.saveFailed)}</span>
            ) : (
              w.channelUrlHint
            )}
          </p>
          <label className="pe-field" htmlFor="cde-channel-label">
            <span>
              <strong>{w.channelLabel}</strong>
              <small>{w.optional}</small>
            </span>
            <input
              id="cde-channel-label"
              type="text"
              value={draft.label}
              maxLength={60}
              placeholder={fallback}
              disabled={saving}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
            />
          </label>
          <p className="pe-form-note">{w.channelLabelHint(fallback)}</p>
          {channel && (
            <button type="button" className="bks-delete" disabled={saving} onClick={() => void remove()}>
              <Icon name="trash" /> {w.removeChannel}
            </button>
          )}
          {error && (
            <div className="pe-error" role="alert">
              <strong>{error}</strong>
            </div>
          )}
        </div>
        <SaveBar w={w} saving={saving} ready={ready} dirty={dirty} needed={w.neededChannel} />
      </form>
      {sheet === "leave" && <LeaveSheet w={w} onStay={() => setSheet(null)} onLeave={onBack} />}
    </main>
  );
}

function fallbackTitle(channel: CardChannel, language: "ru" | "en") {
  return channelName(channel, language, channel.url.replace(/^https?:\/\/(www\.)?/, ""));
}

function SaveBar({ w, saving, ready, dirty, needed }: { w: CardEditorWords; saving: boolean; ready: boolean; dirty: boolean; needed: string }) {
  return (
    <footer className="pe-save-bar">
      <div className="pe-save-state" aria-live="polite">
        {saving ? w.saving : !ready ? needed : dirty ? w.unsaved : ""}
      </div>
      <button type="submit" className="btn pe-save" disabled={!ready || saving || !dirty}>
        {saving ? <span className="pe-spinner" aria-hidden="true" /> : <Icon name="check" />}
        <span>{saving ? w.saving : w.save}</span>
      </button>
    </footer>
  );
}

function LeaveSheet({ w, onStay, onLeave }: { w: CardEditorWords; onStay: () => void; onLeave: () => void }) {
  return (
    <Sheet title={w.leaveTitle} closeLabel={w.close} onClose={onStay}>
      <p>{w.leaveBody}</p>
      <div className="sheet-buttons">
        <button type="button" className="btn btn-secondary" onClick={onStay}>
          {w.stay}
        </button>
        <button type="button" className="btn btn-red" onClick={onLeave}>
          {w.leave}
        </button>
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------------ a material

type MaterialFields = Omit<MaterialDraft, "id" | "version" | "links"> & {
  links: { url: string; label: string }[];
};

function fieldsOf(material: CardMaterial | null): MaterialFields {
  return {
    title: material?.title ?? "",
    url: material?.url ?? "",
    label: material?.label ?? "",
    description: material?.description ?? "",
    source: material?.source ?? "",
    person: material?.person ?? "",
    date: material?.date ?? "",
    links: (material?.links ?? []).map((link) => ({
      url: link.url,
      label: link.label ?? "",
    })),
    onCard: material?.onCard ?? false,
  };
}

function MaterialForm({
  w,
  data,
  material,
  onBack,
  onSaved,
  onRemove,
}: {
  w: CardEditorWords;
  data: MyCard;
  material: CardMaterial | null;
  onBack: () => void;
  onSaved: (material: CardMaterial, spaceId: string | null) => void;
  onRemove: (material: CardMaterial) => Promise<void>;
}) {
  const language = useUiLanguage();
  const initial = useMemo(() => fieldsOf(material), [material]);
  const [draft, setDraft] = useState<MaterialFields>(initial);
  const [cover, setCover] = useState<{ image: string; preview: string } | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"leave" | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (cover) URL.revokeObjectURL(cover.preview);
    },
    [cover],
  );

  const set = (patch: Partial<MaterialFields>) => setDraft((current) => ({ ...current, ...patch }));
  const url = withScheme(draft.url);
  const valid = Boolean(url && webAddress(url));
  const duplicate = valid && data.materials.some((item) => item.id !== material?.id && linkKey(item.url) === linkKey(url));
  const links = draft.links.map((link) => ({
    ...link,
    full: withScheme(link.url),
  }));
  const badLink = links.some((link) => link.url.trim() && !webAddress(link.full));
  const picks = data.materials.filter((item) => item.onCard && item.id !== material?.id).length;
  const canPick = draft.onCard || picks < cardPicksLimit;
  const host = valid ? (webAddress(url)?.hostname.replace(/^www\./, "") ?? "") : "";
  const labels = useMemo(
    () =>
      [...new Set(data.materials.map((item) => item.label).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, language)),
    [data.materials, language],
  );
  const dirty = Boolean(cover) || coverRemoved || JSON.stringify(draft) !== JSON.stringify(initial);
  const ready = valid && !duplicate && draft.title.trim() !== "" && !badLink;
  const coverSrc = cover?.preview ?? (!coverRemoved && material?.cover ? cardCoverPath(material) : null);

  async function pick(picked: File | undefined) {
    if (!picked) return;
    setCoverError(null);
    setCoverBusy(true);
    try {
      const prepared = await prepareCardCover(picked);
      setCover(prepared);
      setCoverRemoved(false);
    } catch (problem) {
      const code = problem instanceof Error ? problem.message : "not-image";
      setCoverError(w.coverErrors[code] ?? w.coverErrors["not-image"]);
    } finally {
      setCoverBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  async function save() {
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      const change: CoverChange = cover ? { image: cover.image } : coverRemoved && material?.cover ? { remove: true } : null;
      const answer = await saveMyCardMaterial(
        data.spaceId,
        {
          id: material?.id,
          version: material?.version,
          title: draft.title.trim(),
          url,
          label: draft.label.trim(),
          description: draft.description.trim(),
          source: draft.source.trim(),
          person: draft.person.trim(),
          date: draft.date,
          links: links
            .filter((link) => link.url.trim())
            .map((link) => ({
              url: link.full,
              label: link.label.trim() || null,
            })),
          onCard: draft.onCard,
        },
        change,
      );
      if (!answer.material) throw new Error(w.saveFailed);
      onSaved(answer.material, answer.spaceId);
    } catch (problem) {
      setError(readableBoksError(problem, w.saveFailed));
      setSaving(false);
    }
  }

  async function remove() {
    if (!material) return;
    setSaving(true);
    try {
      await onRemove(material);
    } catch (problem) {
      setError(readableBoksError(problem, w.removeFailed));
      setSaving(false);
    }
  }

  const preview = {
    id: material?.id ?? "new",
    cover: coverRemoved ? null : (material?.cover ?? null),
    title: draft.title.trim() || "…",
    url,
    label: draft.label.trim() || null,
    source: draft.source.trim() || null,
    person: draft.person.trim() || null,
    date: draft.date || null,
  };
  const previewMeta = [preview.label, materialSource(preview)].filter(Boolean).join(" · ");
  const back = () => (dirty ? setSheet("leave") : onBack());

  return (
    <main className="page pe-page cde-page cde-form">
      <Topbar title={w.title} backLabel={w.back} languageLabel={w.language} onBack={back} />
      <header className="pe-heading">
        <h1>{material ? material.title : w.newMaterial}</h1>
      </header>
      <form
        className="cde-form-body"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="bks-fields cde-fields">
          <label className="pe-field" htmlFor="cde-url">
            <span>
              <strong>{w.url}</strong>
            </span>
            <input
              id="cde-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={draft.url}
              maxLength={2000}
              placeholder="https://"
              disabled={saving}
              aria-invalid={Boolean(draft.url.trim()) && (!valid || duplicate)}
              aria-describedby="cde-url-note"
              onChange={(event) => set({ url: event.target.value })}
            />
          </label>
          <p className="pe-form-note" id="cde-url-note">
            {draft.url.trim() && !valid ? (
              <span className="pe-field-error">{w.badUrl}</span>
            ) : duplicate ? (
              <span className="pe-field-error">{readableBoksError({ message: "This link is already among the materials." }, w.saveFailed)}</span>
            ) : (
              w.urlHint
            )}
          </p>
          <label className="pe-field" htmlFor="cde-title">
            <span>
              <strong>{w.materialTitle}</strong>
            </span>
            <input id="cde-title" type="text" value={draft.title} maxLength={220} disabled={saving} onChange={(event) => set({ title: event.target.value })} />
          </label>
          <div className="cde-pair">
            <label className="pe-field" htmlFor="cde-label">
              <span>
                <strong>{w.label}</strong>
                <small>{w.optional}</small>
              </span>
              <input
                id="cde-label"
                type="text"
                list="cde-labels"
                value={draft.label}
                maxLength={65}
                placeholder={w.labelHint}
                disabled={saving}
                onChange={(event) => set({ label: event.target.value })}
              />
              <datalist id="cde-labels">
                {labels.map((label) => (
                  <option key={label} value={label} />
                ))}
              </datalist>
            </label>
            <label className="pe-field" htmlFor="cde-date">
              <span>
                <strong>{w.date}</strong>
                <small>{w.optional}</small>
              </span>
              <input
                id="cde-date"
                type="date"
                min="1800-01-01"
                max="2100-12-31"
                value={draft.date}
                disabled={saving}
                onChange={(event) => set({ date: event.target.value })}
              />
            </label>
          </div>
          <div className="cde-pair">
            <label className="pe-field" htmlFor="cde-source">
              <span>
                <strong>{w.source}</strong>
                <small>{w.optional}</small>
              </span>
              <input
                id="cde-source"
                type="text"
                value={draft.source}
                maxLength={160}
                placeholder={host}
                disabled={saving}
                onChange={(event) => set({ source: event.target.value })}
              />
            </label>
            <label className="pe-field" htmlFor="cde-person">
              <span>
                <strong>{w.person}</strong>
                <small>{w.optional}</small>
              </span>
              <input
                id="cde-person"
                type="text"
                value={draft.person}
                maxLength={160}
                disabled={saving}
                onChange={(event) => set({ person: event.target.value })}
              />
            </label>
          </div>
          <label className="pe-field bks-area" htmlFor="cde-description">
            <span>
              <strong>{w.description}</strong>
              <small>{w.optional}</small>
            </span>
            <textarea
              id="cde-description"
              rows={3}
              value={draft.description}
              maxLength={1200}
              disabled={saving}
              onChange={(event) => set({ description: event.target.value })}
            />
          </label>

          <section className="cde-cover-field" aria-labelledby="cde-cover-title">
            <h2 id="cde-cover-title">
              {w.cover} <small>{w.optional}</small>
            </h2>
            <div className="cde-cover">
              <button
                type="button"
                className="cde-cover__pick"
                onClick={() => file.current?.click()}
                disabled={coverBusy || saving}
                aria-label={coverSrc ? w.coverChange : w.coverPick}
              >
                {coverSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverSrc} alt="" width={96} height={96} />
                ) : (
                  <Icon name="upload" />
                )}
              </button>
              <div>
                <p className="pe-form-note">{w.coverHint}</p>
                <div className="cde-cover__buttons">
                  <button type="button" className="pe-photo-link" disabled={coverBusy || saving} onClick={() => file.current?.click()}>
                    {coverBusy ? w.loading : coverSrc ? w.coverChange : w.coverPick}
                  </button>
                  {coverSrc && (
                    <button
                      type="button"
                      className="pe-photo-link"
                      disabled={coverBusy || saving}
                      onClick={() => {
                        setCover(null);
                        setCoverRemoved(true);
                      }}
                    >
                      {w.coverRemove}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void pick(event.target.files?.[0])} />
            {coverError && (
              <p className="pe-field-error" role="alert">
                {coverError}
              </p>
            )}
          </section>

          <section className="cde-links" aria-labelledby="cde-links-title">
            <h2 id="cde-links-title">
              {w.links} <small>{w.optional}</small>
            </h2>
            <p className="pe-form-note">{w.linksHint}</p>
            {links.map((link, index) => (
              <div className="cde-link" key={index}>
                <input
                  type="url"
                  inputMode="url"
                  autoCapitalize="off"
                  spellCheck={false}
                  aria-label={`${w.linkUrl} ${index + 1}`}
                  placeholder="https://"
                  value={link.url}
                  maxLength={2000}
                  disabled={saving}
                  aria-invalid={Boolean(link.url.trim()) && !webAddress(link.full)}
                  onChange={(event) =>
                    set({
                      links: draft.links.map((item, at) => (at === index ? { ...item, url: event.target.value } : item)),
                    })
                  }
                />
                <input
                  type="text"
                  aria-label={`${w.linkLabel} ${index + 1}`}
                  placeholder={webAddress(link.full)?.hostname.replace(/^www\./, "") || w.linkLabel}
                  value={link.label}
                  maxLength={80}
                  disabled={saving}
                  onChange={(event) =>
                    set({
                      links: draft.links.map((item, at) => (at === index ? { ...item, label: event.target.value } : item)),
                    })
                  }
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={w.removeLink}
                  disabled={saving}
                  onClick={() => set({ links: draft.links.filter((_, at) => at !== index) })}
                >
                  <Icon name="x" />
                </button>
              </div>
            ))}
            {badLink && <p className="pe-field-error">{w.badUrl}</p>}
            {draft.links.length < 8 && (
              <button
                type="button"
                className="pe-photo-link cde-link-add"
                disabled={saving}
                onClick={() => set({ links: [...draft.links, { url: "", label: "" }] })}
              >
                + {w.addLink}
              </button>
            )}
          </section>

          <label className="cde-check">
            <input type="checkbox" checked={draft.onCard} disabled={saving || !canPick} onChange={(event) => set({ onCard: event.target.checked })} />
            <span>
              <strong>{w.showOnCard}</strong>
              <small>{canPick ? w.showOnCardHint : w.picksFull}</small>
            </span>
          </label>

          <section className="cde-preview" aria-label={w.preview}>
            <h2>{w.preview}</h2>
            <div className="cde-row cde-row--material">
              <span className="cde-row__main">
                <MaterialThumb material={preview} preview={cover?.preview} />
                <span className="cde-row__text">
                  <strong>{preview.title}</strong>
                  <small>{previewMeta}</small>
                </span>
              </span>
              <span className="cde-date">{materialDisplay(preview, language).dateLabel}</span>
            </div>
          </section>

          {material && (
            <button type="button" className="bks-delete" disabled={saving} onClick={() => void remove()}>
              <Icon name="trash" /> {w.removeMaterial}
            </button>
          )}
          {error && (
            <div className="pe-error" role="alert">
              <strong>{error}</strong>
            </div>
          )}
        </div>
        <SaveBar w={w} saving={saving} ready={ready} dirty={dirty} needed={w.needed} />
      </form>
      {sheet === "leave" && <LeaveSheet w={w} onStay={() => setSheet(null)} onLeave={onBack} />}
    </main>
  );
}

// ------------------------------------------------------------------ paste a list

type PastedRow = {
  key: string;
  url: string;
  title: string;
  destination: "channel" | "material";
  network: CardNetwork;
  source: string;
  date: string;
  person: string;
  description: string;
  exists: boolean;
  chosen: boolean;
};

const clip = (value: string | undefined, length: number) => [...(value ?? "").trim()].slice(0, length).join("");

function PasteList({
  w,
  data,
  onBack,
  onAdded,
}: {
  w: CardEditorWords;
  data: MyCard;
  onBack: () => void;
  onAdded: (next: MyCard, added: number, skipped: number) => void;
}) {
  const language = useUiLanguage();
  const [text, setText] = useState("");
  const [rows, setRows] = useState<PastedRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function read() {
    const known = {
      channel: new Set(data.channels.map((item) => linkKey(item.url))),
      material: new Set(data.materials.map((item) => linkKey(item.url))),
    };
    const seen = new Set<string>();
    const parsed = parseLinkList(text, language)
      .filter((item) => webAddress(item.url))
      .map((item, index): PastedRow => {
        const key = linkKey(item.url);
        const exists = known[item.destination].has(key) || seen.has(`${item.destination}:${key}`);
        seen.add(`${item.destination}:${key}`);
        return {
          key: `${index}:${key}`,
          url: item.url,
          title: clip(item.title, 220),
          destination: item.destination,
          network: item.network,
          source: clip(item.source, 160),
          date: item.date ?? "",
          person: clip(item.person, 160),
          description: clip(item.description, 1200),
          exists,
          chosen: !exists,
        };
      });
    setRows(parsed);
    setError(parsed.length ? null : w.nothingFound);
  }

  const chosen = (rows ?? []).filter((row) => row.chosen && (row.destination === "channel" || row.title.trim()));
  const change = (key: string, patch: Partial<PastedRow>) =>
    setRows((current) => current?.map((row) => (row.key === key ? { ...row, ...patch } : row)) ?? null);

  async function add() {
    if (!chosen.length || saving) return;
    setSaving(true);
    setError(null);
    try {
      const answer = await addMyCardLinks(
        data.spaceId,
        chosen.filter((row) => row.destination === "channel").map((row) => ({ network: networkOf(row.url), url: row.url })),
        chosen
          .filter((row) => row.destination === "material")
          .map((row) => ({
            title: row.title.trim(),
            url: row.url,
            ...(row.source ? { source: row.source } : {}),
            ...(row.person ? { person: row.person } : {}),
            ...(row.date ? { date: row.date } : {}),
            ...(row.description ? { description: row.description } : {}),
          })),
      );
      onAdded(
        {
          ...data,
          spaceId: answer.spaceId,
          channels: answer.channels,
          materials: answer.materials,
        },
        answer.added,
        answer.skipped,
      );
    } catch (problem) {
      setError(readableBoksError(problem, w.addFailed));
      setSaving(false);
    }
  }

  return (
    <main className="page pe-page cde-page cde-form cde-paste-page">
      <Topbar title={w.title} backLabel={w.back} languageLabel={w.language} onBack={onBack} />
      <header className="pe-heading">
        <h1>{w.pasteTitle}</h1>
        <p>{w.pasteIntro}</p>
      </header>
      {rows === null || rows.length === 0 ? (
        <div className="bks-fields cde-fields">
          <label className="pe-field bks-area" htmlFor="cde-paste">
            <textarea
              id="cde-paste"
              aria-label={w.pasteTitle}
              rows={12}
              value={text}
              placeholder={w.pastePlaceholder}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          {error && (
            <p className="pe-field-error" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn cde-read" disabled={!text.trim()} onClick={read}>
            {w.read}
          </button>
        </div>
      ) : (
        <>
          <ol className="cde-list cde-pasted">
            {rows.map((row) => (
              <li key={row.key} className={`cde-pasted__row${row.exists ? " is-known" : ""}`}>
                <input
                  type="checkbox"
                  checked={row.chosen}
                  disabled={saving || row.exists}
                  aria-label={row.title || row.url}
                  onChange={(event) => change(row.key, { chosen: event.target.checked })}
                />
                <div className="cde-pasted__main">
                  {row.destination === "material" ? (
                    <input
                      type="text"
                      value={row.title}
                      maxLength={220}
                      disabled={saving || row.exists}
                      aria-label={w.materialTitle}
                      onChange={(event) => change(row.key, { title: event.target.value })}
                    />
                  ) : (
                    <strong>
                      <ChannelIcon network={row.network} /> {channelName({ network: row.network, url: row.url, label: null }, language, row.url)}
                    </strong>
                  )}
                  <small>
                    {[
                      row.date &&
                        materialDisplay(
                          {
                            label: null,
                            date: row.date,
                            person: null,
                            source: null,
                            url: row.url,
                            title: "",
                          },
                          language,
                        ).dateLabel,
                      row.source,
                      row.url.replace(/^https?:\/\/(www\.)?/, ""),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    {row.exists ? <em> · {w.already}</em> : null}
                  </small>
                </div>
                <button
                  type="button"
                  className="cde-kind"
                  disabled={saving || row.exists}
                  onClick={() =>
                    change(row.key, {
                      destination: row.destination === "channel" ? "material" : "channel",
                      title: row.title || row.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 220),
                    })
                  }
                >
                  {row.destination === "channel" ? w.toChannels : w.toMaterials}
                </button>
              </li>
            ))}
          </ol>
          {error && (
            <div className="pe-error" role="alert">
              <strong>{error}</strong>
            </div>
          )}
          <footer className="pe-save-bar">
            <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setRows(null)}>
              {w.again}
            </button>
            <button type="button" className="btn pe-save" disabled={!chosen.length || saving} onClick={() => void add()}>
              {saving ? <span className="pe-spinner" aria-hidden="true" /> : <Icon name="plus" />}
              <span>{saving ? w.saving : w.addSelected(chosen.length)}</span>
            </button>
          </footer>
        </>
      )}
    </main>
  );
}
