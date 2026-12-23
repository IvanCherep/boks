"use client";

import { supabase } from "@/lib/boks/supabase-client";
import { cardDesignOf } from "@/lib/boks/author-card/designs";
import { channelFrom, materialFrom, type CardChannel, type CardLink, type CardMaterial, type CardNetwork } from "@/lib/boks/author-card/model";

/**
 * The визитка editor's side: every call is an RPC of
 * `20261217100000_boks_author_cards.sql`, which checks who may edit which
 * page and every field. Nothing is decided here.
 */

export type MyCard = {
  spaceId: string | null;
  status: string | null;
  handle: string | null;
  name: string | null;
  canEdit: boolean;
  /** The chosen look (`designs.ts`). */
  design: string;
  channels: CardChannel[];
  materials: CardMaterial[];
};

export type ChannelDraft = { id?: string; version?: number; network: CardNetwork; url: string; label: string };

export type MaterialDraft = {
  id?: string;
  version?: number;
  title: string;
  url: string;
  label: string;
  description: string;
  source: string;
  person: string;
  date: string;
  links: CardLink[];
  onCard: boolean;
};

/** A new cover (`prepareCardCover`), or the old one taken away. */
export type CoverChange = { image: string } | { remove: true } | null;

function client() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

const list = <T,>(value: unknown, read: (item: unknown) => T | null) =>
  (Array.isArray(value) ? value : []).map(read).filter((item): item is T => item !== null);

function cardFrom(raw: Record<string, unknown>): Pick<MyCard, "channels" | "materials"> {
  return { channels: list(raw.channels, channelFrom), materials: list(raw.materials, materialFrom) };
}

export async function loadMyCard(spaceId: string | null = null): Promise<MyCard> {
  const result = await client().rpc("get_my_author_card", { p_space_id: spaceId });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as Record<string, unknown>;
  return {
    spaceId: typeof raw.spaceId === "string" ? raw.spaceId : null,
    status: typeof raw.status === "string" ? raw.status : null,
    handle: typeof raw.handle === "string" ? raw.handle : null,
    name: typeof raw.name === "string" ? raw.name : null,
    canEdit: raw.canEdit === true,
    design: cardDesignOf(raw.design).id,
    ...cardFrom(raw),
  };
}

export async function saveMyCardDesign(spaceId: string | null, design: string) {
  const result = await client().rpc("set_my_author_card_design", { p_space_id: spaceId, p_design: design });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as { spaceId?: unknown; design?: unknown };
  return { spaceId: typeof raw.spaceId === "string" ? raw.spaceId : spaceId, design: cardDesignOf(raw.design).id };
}

export async function saveMyCardChannel(spaceId: string | null, draft: ChannelDraft) {
  const result = await client().rpc("save_my_author_card_channel", {
    p_space_id: spaceId,
    p_channel: { id: draft.id ?? null, version: draft.version ?? null, network: draft.network, url: draft.url, label: draft.label },
  });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as { spaceId?: unknown; channel?: unknown };
  return { spaceId: typeof raw.spaceId === "string" ? raw.spaceId : spaceId, channel: channelFrom(raw.channel) };
}

export async function saveMyCardMaterial(spaceId: string | null, draft: MaterialDraft, cover: CoverChange) {
  const result = await client().rpc("save_my_author_card_material", {
    p_space_id: spaceId,
    p_material: {
      id: draft.id ?? null,
      version: draft.version ?? null,
      title: draft.title,
      url: draft.url,
      label: draft.label,
      description: draft.description,
      source: draft.source,
      person: draft.person,
      date: draft.date || null,
      links: draft.links.filter((link) => link.url.trim()),
      onCard: draft.onCard,
    },
    p_cover: cover,
  });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as { spaceId?: unknown; material?: unknown };
  return { spaceId: typeof raw.spaceId === "string" ? raw.spaceId : spaceId, material: materialFrom(raw.material) };
}

export async function addMyCardLinks(
  spaceId: string | null,
  channels: { network: CardNetwork; url: string; label?: string }[],
  materials: { title: string; url: string; label?: string; source?: string; person?: string; date?: string; description?: string }[]
) {
  const result = await client().rpc("add_my_author_card_links", { p_space_id: spaceId, p_channels: channels, p_materials: materials });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as Record<string, unknown>;
  return {
    spaceId: typeof raw.spaceId === "string" ? raw.spaceId : spaceId,
    added: typeof raw.added === "number" ? raw.added : 0,
    skipped: typeof raw.skipped === "number" ? raw.skipped : 0,
    ...cardFrom(raw),
  };
}

export async function setMyCardPick(materialId: string, onCard: boolean) {
  const result = await client().rpc("set_my_author_card_pick", { p_material_id: materialId, p_on_card: onCard });
  if (result.error) throw result.error;
  return materialFrom((result.data as { material?: unknown } | null)?.material);
}

export async function removeMyCardItem(kind: "channel" | "material", id: string) {
  const result = await client().rpc("remove_my_author_card_item", { p_kind: kind, p_id: id });
  if (result.error) throw result.error;
}

export async function restoreMyCardItem(kind: "channel" | "material", id: string) {
  const result = await client().rpc("restore_my_author_card_item", { p_kind: kind, p_id: id });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as { channel?: unknown; material?: unknown };
  return kind === "channel" ? channelFrom(raw.channel) : materialFrom(raw.material);
}

export async function saveMyCardOrder(spaceId: string, kind: "channel" | "material", ids: string[]) {
  const result = await client().rpc("save_my_author_card_order", { p_space_id: spaceId, p_kind: kind, p_ids: ids });
  if (result.error) throw result.error;
}

/**
 * A picked picture as a material's cover: a 320 px square, as the card and
 * the lists show it. A tall picture (a poster, a jacket) is fitted whole on a
 * paper matte so its lettering stays; anything else fills the square. WebP,
 * JPEG where the browser writes no WebP; base64 for the RPC.
 */
export async function prepareCardCover(file: File): Promise<{ image: string; preview: string }> {
  if (!file.type.startsWith("image/")) throw new Error("not-image");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("not-image");
  });
  const { width, height } = bitmap;
  if (width < 48 || height < 48) throw new Error("too-small");
  const side = 320;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("not-image");
  context.imageSmoothingQuality = "high";
  if (height > width * 1.25) {
    context.fillStyle = "#ede8e0";
    context.fillRect(0, 0, side, side);
    const scale = side / height;
    const drawn = width * scale;
    context.drawImage(bitmap, (side - drawn) / 2, 0, drawn, side);
  } else {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, side, side);
    const scale = Math.max(side / width, side / height);
    const w = width * scale;
    const h = height * scale;
    context.drawImage(bitmap, (side - w) / 2, (side - h) / 2, w, h);
  }
  bitmap.close?.();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await encode("image/webp", 0.84);
  if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg", 0.86);
  if (!blob || blob.size > 400_000) throw new Error("too-large");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return { image: btoa(binary), preview: URL.createObjectURL(blob) };
}
