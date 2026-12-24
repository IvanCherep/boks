"use client";

import type { AuthorBokSubmission, BokReviewStatus } from "@/components/boks/client-types";

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/lib/boks/supabase-client";
import { getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { linkOnlyCover, linkOnlyFilePath } from "@/lib/boks/link-only";
import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import { ownPhotoUrl } from "@/lib/boks/author/own-photo";
import { prepareRequestPhoto } from "@/lib/boks/author/author-photo";

/**
 * What the redesigned cabinet (design "Boks-Author-Desk", 2026-12-16) reads
 * about the author's own pieces, in one place.
 *
 * The design reads a piece by its id while drawing (`piece(id)`): its cover,
 * its Series, its length, where its manuscript stopped. Here that is one call
 * (`get_my_cabinet`, 20261218100000_boks_author_cabinet.sql) kept in memory
 * for the page; a component that draws from it subscribes with
 * `useCabinet()` and draws again when it arrives. The chat with the editors
 * is the same: `useEditorialChat()` over `get_my_editorial_chat`.
 */

async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new Error("Supabase is not configured.");
  // A guest (or a page still waking its session) asks nothing: the cabinet's reads are its author's.
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.is_anonymous) throw new SignedOut();
  const result = await supabase.rpc(name, args);
  if (result.error) throw result.error;
  return result.data as T;
}

/** Asked without an account: the store stays empty, and reads again on the next ask. */
class SignedOut extends Error {}

// ------------------------------------------------------------ one store, many readers

function createStore<T>(load: () => Promise<T>) {
  let value: T | null = null;
  let version = 0;
  let pending: Promise<T> | null = null;
  const listeners = new Set<() => void>();
  const notify = () => {
    version++;
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => value,
    set(next: T) {
      value = next;
      notify();
    },
    /** Reads once per page; `force` reads again (after a change made elsewhere). */
    load(force = false) {
      if (pending) return pending;
      if (value && !force) return Promise.resolve(value);
      pending = load()
        .then((next) => {
          value = next;
          notify();
          return next;
        })
        .finally(() => {
          pending = null;
        });
      return pending;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => version,
    clear() {
      value = null;
      notify();
    },
  };
}

// ------------------------------------------------------------ the author's pieces

export type CabinetSeries = {
  state: string | null;
  workId: string | null;
  workStatus: string | null;
  seriesPiece: string | null;
  seriesPublished: boolean;
  live: boolean;
  publishedAt: string | null;
  seconds: number | null;
  cover: string | null;
  focus: string | null;
};

type ServerPiece = {
  id: string;
  title: string;
  status: BokReviewStatus;
  updatedAt: string;
  createdAt: string;
  publishedAt: string | null;
  slug: string | null;
  coverVersion: number | null;
  form: "poem" | "prose";
  excerpt: string | null;
  chosenVoice: boolean;
  decision: boolean;
  series: CabinetSeries | null;
};

export type CabinetPiece = ServerPiece & {
  /** The cover readers see: the Series' own picture, else the bok's artwork. */
  art: string | null;
  focus: string;
  /** The Series' length in seconds; 0 when there is none. */
  duration: number;
  /** A draft's first lines (the library shows them in place of a cover). */
  text: string;
  /** Published bok whose Series the author took off the site. */
  seriesRemoved: boolean;
  /** Where the manuscript stopped, for `manuscriptPath`. */
  chosen: string | null;
};

export type CabinetSummary = { readers: number; readersWeek: number; followers: number; likes: number; comments: number };
type Cabinet = { asOf: string; summary: CabinetSummary; pieces: CabinetPiece[]; byId: Map<string, CabinetPiece> };

function coverOf(piece: ServerPiece) {
  const series = piece.series;
  if (series?.cover) return series.cover;
  if (series?.seriesPiece) return linkOnlyCover(series.seriesPiece);
  return getBokArtwork({ id: piece.id, coverVersion: piece.coverVersion });
}

function toPiece(piece: ServerPiece): CabinetPiece {
  const series = piece.series;
  return {
    ...piece,
    art: coverOf(piece),
    focus: series?.focus || "50% 50%",
    duration: Number(series?.seconds) || 0,
    text: piece.excerpt ?? "",
    seriesRemoved: Boolean(series && piece.status === "published" && series.state === "published" && !series.live && !series.seriesPublished),
    chosen: piece.chosenVoice ? "chosen" : null,
  };
}

const cabinet = createStore<Cabinet>(async () => {
  const data = await call<{ asOf: string; summary: CabinetSummary; pieces: ServerPiece[] }>("get_my_cabinet");
  const pieces = (data.pieces ?? []).map(toPiece);
  return { asOf: data.asOf, summary: data.summary, pieces, byId: new Map(pieces.map((piece) => [piece.id, piece])) };
});

/** Subscribes the component to the author's pieces and reads them once per page. */
export function useCabinet() {
  useSyncExternalStore(cabinet.subscribe, cabinet.version, () => 0);
  useEffect(() => {
    void cabinet.load().catch(() => undefined);
  }, []);
  return cabinet.get();
}

export const refreshCabinet = () => cabinet.load(true).catch(() => null);
export const cabinetLoaded = () => cabinet.get() !== null;

/** One of the author's pieces, or undefined until the cabinet has been read. */
export function piece(id: string): CabinetPiece | undefined {
  return cabinet.get()?.byId.get(id);
}

/** The five totals over all of the author's boks; null until read. */
/** A piece as the cabinet's menus take it, when the library has not listed it (opened by its address). */
export function submissionOf(piece: CabinetPiece): AuthorBokSubmission {
  return {
    id: piece.id, title: piece.title, body: "", genre: "", mood: "", authorName: "", wordCount: 0, likes: 0, comments: 0,
    publishedAt: piece.publishedAt, minutes: 0, status: piece.status, submittedAt: null, reviewedAt: null, reviewNote: null,
    createdAt: piece.createdAt, updatedAt: piece.updatedAt, excerpt: piece.excerpt,
  };
}

export function audience() {
  const data = cabinet.get();
  return data ? { followers: data.summary.followers, summary: data.summary, asOf: data.asOf } : null;
}

/** Where readers find a published bok, its Series and the Series' sound. */
export function publicationFor(id: string) {
  const bok = piece(id);
  if (!bok || bok.status !== "published") return null;
  const series = bok.series && !bok.seriesRemoved && (bok.series.live || bok.series.seriesPublished) ? `/b/${encodeURIComponent(bok.slug || bok.id)}` : null;
  const mp3 = series && bok.series?.seriesPiece ? linkOnlyFilePath(bok.series.seriesPiece, "narration.mp3") : null;
  return { url: `/b/${encodeURIComponent(bok.slug || bok.id)}`, series, mp3 };
}

/** The whole text of one of the author's own pieces, for the cabinet's reading view. */
export const loadMyBokText = (id: string) =>
  call<{ id: string; title: string; text: string; authorName: string; form: "poem" | "prose" }>("get_my_bok_text", { p_reel_id: id });

/** The device's storage keys are the product's own (the design prefixes them per demo account). */
export const storageKey = (key: string) => key;

// ------------------------------------------------------------ the author themself

type Me = { id: string; handle: string; name: string; photo: string | null };
let me: Me = { id: "", handle: "", name: "", photo: null };
const meListeners = new Set<() => void>();
let meVersion = 0;

/**
 * The cabinet tells this module who is signed in, for bylines and the comment list.
 * `photo` is the page's own photo (base64, `get_my_author_page`): the author sees it
 * even while the page is closed and its public address answers 404.
 */
export function setCabinetAuthor(next: { handle: string | null; name: string | null; photoVersion?: number | null; photo?: string | null }) {
  const handle = next.handle ?? "";
  const photo = handle ? ownPhotoUrl(next.photo, next.photoVersion) ?? authorPhotoPath(handle, next.photoVersion ?? null, "s") : null;
  if (me.handle === handle && me.name === (next.name ?? "") && me.photo === photo) return;
  me = { id: handle, handle, name: next.name ?? "", photo };
  meVersion++;
  meListeners.forEach((listener) => listener());
}

export function useCabinetAuthor() {
  useSyncExternalStore(
    (listener) => {
      meListeners.add(listener);
      return () => meListeners.delete(listener);
    },
    () => meVersion,
    () => 0,
  );
  return me;
}

/** The design's `context()`: who the author is, as the cabinet shows them. */
export function context() {
  return { me: { id: me.handle }, profile: { name: me.name || (me.handle ? `@${me.handle}` : ""), handle: me.handle, image: me.photo } };
}

// ------------------------------------------------------------ comments

export type BokComment = { id: number; body: string; createdAt: string; handle: string | null; mine: boolean; parentId: number | null; likes: number };

/** A bok's comments, newest first, with the comment each reply answers (`get_my_bok_comments`). */
export async function loadComments(id: string, signal?: AbortSignal) {
  if (!supabase) throw new Error("Supabase is not configured.");
  let query = supabase.rpc("get_my_bok_comments", { p_reel_id: id, p_limit: 200 });
  if (signal) query = query.abortSignal(signal);
  const result = await query;
  if (result.error) throw result.error;
  return ((result.data as { items?: BokComment[] } | null)?.items ?? []) as BokComment[];
}

/**
 * Conversations, newest first; each reply right under what it answers, in
 * the order they were written. A reply whose comment is gone stands alone.
 */
export function threadOrder<T extends { id: number; parentId: number | null; createdAt: string }>(comments: T[]): T[] {
  const ids = new Set(comments.map((comment) => comment.id));
  const replies = new Map<number, T[]>();
  const roots: T[] = [];
  for (const comment of comments) {
    if (comment.parentId != null && ids.has(comment.parentId)) {
      const list = replies.get(comment.parentId) ?? [];
      list.push(comment);
      replies.set(comment.parentId, list);
    } else roots.push(comment);
  }
  const time = (comment: T) => Date.parse(comment.createdAt) || 0;
  roots.sort((a, b) => time(b) - time(a) || b.id - a.id);
  const out: T[] = [];
  const visit = (comment: T) => {
    out.push(comment);
    for (const reply of (replies.get(comment.id) ?? []).sort((a, b) => time(a) - time(b) || a.id - b.id)) visit(reply);
  };
  roots.forEach(visit);
  return out;
}

// ------------------------------------------------------------ music line

export const loadMusic = async (id: string) => (await call<string | null>("get_my_bok_music", { p_bok_id: id })) ?? "";
export const saveMusic = (id: string, music: string) => call<unknown>("set_my_bok_music", { p_bok_id: id, p_music: music });

// ------------------------------------------------------------ the chat with the editors

export type ChatPost = {
  id: string;
  bokId: string | null;
  text: string;
  at: string;
  from: "editors" | "author";
  unread: boolean;
  /** The editors have opened the conversation since this message of the author's. */
  read?: boolean;
  /** The message carries a photo for the page (`get_space_message_photo`). */
  photo?: boolean;
};
export type ChatBook = { id: string; title: string; art?: string | null; focus?: string; status: string; workId?: string };
export type ChatThread = { book: ChatBook; posts: ChatPost[]; unread: number };

type ServerChat = {
  open: boolean;
  unread: number;
  messages: { id: string; fromAuthor: boolean; body: string; bokId: string | null; workId: string | null; title: string | null; photo: boolean; createdAt: string; unread: boolean; read: boolean }[];
  books: { id: string; title: string; status: string; coverVersion: number | null; seriesPiece: string | null; updatedAt: string }[];
};

const chat = createStore<ServerChat>(() => call<ServerChat>("get_my_editorial_chat"));

/** Subscribes to the chat; reads it once per page. */
export function useEditorialChat() {
  useSyncExternalStore(chat.subscribe, chat.version, () => 0);
  useEffect(() => {
    void chat.load().catch(() => undefined);
  }, []);
  return chat.get();
}

export const loadEditorialChat = (force = true) => chat.load(force);

function bookOf(row: ServerChat["books"][number]): ChatBook {
  const cabinetPiece = piece(row.id);
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    art: cabinetPiece?.art ?? (row.seriesPiece ? linkOnlyCover(row.seriesPiece) : getBokArtwork({ id: row.id, coverVersion: row.coverVersion })),
    focus: cabinetPiece?.focus,
    workId: cabinetPiece?.series?.workId ?? undefined,
  };
}

/** The design's inbox: a thread per bok, and the general conversation as a feed. */
export function editorialInbox() {
  const data = chat.get();
  const topics = new Map<string, ChatThread>();
  for (const row of data?.books ?? []) topics.set(row.id, { book: bookOf(row), posts: [], unread: 0 });
  const rows = new Map<string, ChatPost>();
  for (const message of data?.messages ?? []) {
    const post: ChatPost = {
      id: message.id,
      bokId: message.bokId,
      text: message.body,
      at: message.createdAt,
      from: message.fromAuthor ? "author" : "editors",
      unread: message.unread,
      read: message.read,
      photo: message.photo,
    };
    if (!post.bokId) {
      rows.set("post/" + post.id, post);
      continue;
    }
    const id = post.bokId;
    if (!topics.has(id)) topics.set(id, { book: { id, title: message.title ?? "", status: "archived" }, posts: [], unread: 0 });
    const thread = topics.get(id)!;
    thread.posts.push(post);
    if (post.unread) thread.unread++;
    // A thread has one place in the inbox, at its latest message.
    rows.delete("book/" + id);
    rows.set("book/" + id, post);
  }
  return { topics, feed: [...rows.values()], unread: data?.unread ?? 0, open: data?.open ?? false, loaded: Boolean(data) };
}

/** A bok's thread as the Workshop's notes: who said what, oldest first. */
export function bokNotes(id: string) {
  return (editorialInbox().topics.get(id)?.posts ?? []).map(({ from, at, text }) => ({ from, at, text }));
}

/** Opening the chat reads the editors' messages (one mark for the page, as My page always did). */
export async function readEditorialChat(_id: string | null) {
  const data = chat.get();
  if (!data?.unread) return;
  await call<void>("mark_author_space_messages_seen");
  chat.set({ ...data, unread: 0, messages: data.messages.map((message) => ({ ...message, unread: false })) });
}

export async function deleteEditorialMessage(id: string) {
  chat.set(await call<ServerChat>("delete_my_editorial_message", { p_id: id }));
}

export async function sendBokMessage(id: string | null, body: string) {
  chat.set(await call<ServerChat>("send_my_editorial_message", { p_body: body, p_bok_id: id }));
  return id ? bokNotes(id) : [];
}

/** A new photo for the page goes to the editors; the page keeps its photo until they change it. */
export async function requestProfilePhoto(photo: Blob, body: string) {
  const prepared = await prepareRequestPhoto(photo);
  chat.set(await call<ServerChat>("request_my_author_photo", { p_photo: prepared, p_body: body }));
}

/** A photo sent in the chat, as an address the page can show. */
export async function messagePhotoUrl(id: string) {
  const base64 = await call<string>("get_space_message_photo", { p_id: id });
  return `data:image/jpeg;base64,${base64}`;
}

// ------------------------------------------------------------ the page's address


/** What the address would meet: free, mine, invalid, reserved, account, page or moved. */
export const checkMyHandle = (handle: string) => call<string>("check_my_handle", { p_handle: handle });
