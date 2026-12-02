import { supabase } from "@/lib/boks/supabase-client";
import type { MyReaderProfile } from "@/components/boks/client-types";
import { tidyLine, tidyParagraph, type ReaderProfileDraft } from "./identity";

/** A reader's page as anyone may see it (`get_boks_reader_profile`). */
export type ReaderProfilePage = {
  handle: string;
  isMe: boolean;
  /** Without a complete profile the page shows the @handle and nothing more. */
  complete: boolean;
  displayName: string | null;
  place: string | null;
  interests: string | null;
  avatar: string | null;
  photoVersion: number | null;
  /** A background they hold and chose; null is the house background. */
  background: string | null;
  /** Links to their author page. */
  isAuthor: boolean;
  readingSince: string | null;
  likesCount: number;
  likes: ReaderProfileLike[];
  /** Published author and editorial pages they follow, newest first (≤ 48). */
  followingCount: number;
  following: ReaderProfileFollow[];
  /** Lines they saved, from boks still published: how many, and the newest three. */
  quotesCount: number;
  quotes: ReaderProfileQuote[];
};

export type ReaderProfileQuote = {
  id: string;
  passage: string;
  storyId: string;
  slug: string | null;
  title: string;
  authorName: string | null;
  savedAt: string;
};

export type ReaderProfileFollow = {
  handle: string;
  name: string;
  /** `editorial`: a page the team runs for a classic. */
  kind: "author" | "editorial";
  photoVersion: number | null;
};

export type ReaderProfileLike = {
  storyId: string;
  title: string;
  authorName: string | null;
  authorHandle: string | null;
  minutes: number;
  likedAt: string;
};

/** Short addresses (`/b/<slug>`) for boks known by id; ids without one are left out. */
export async function loadBokShareSlugs(ids: readonly string[]): Promise<Record<string, string>> {
  if (!supabase || !ids.length) return {};
  const result = await supabase.rpc("get_bok_share_slugs", { p_ids: ids.slice(0, 60) });
  return result.error || !result.data || typeof result.data !== "object" ? {} : (result.data as Record<string, string>);
}

export async function loadReaderProfile(handle: string): Promise<ReaderProfilePage | null> {
  if (!supabase) return null;
  const result = await supabase.rpc("get_boks_reader_profile", { p_handle: handle });
  if (result.error) throw result.error;
  return (result.data ?? null) as ReaderProfilePage | null;
}

/** Saves the caller's own profile; the answer is the profile as stored. */
export async function saveMyReaderProfile(draft: ReaderProfileDraft): Promise<MyReaderProfile> {
  if (!supabase) throw new Error("Profiles need the boks server.");
  const result = await supabase.rpc("save_my_reader_profile", {
    p_first_name: tidyLine(draft.firstName),
    p_last_name: tidyLine(draft.lastName),
    p_place: tidyLine(draft.place),
    p_interests: tidyParagraph(draft.interests),
    p_avatar: draft.avatar ?? "",
    p_background: draft.background ?? "",
  });
  if (result.error) throw result.error;
  return result.data as MyReaderProfile;
}

/** The caller's own profile as it stands now, quests included; null for a guest. */
export async function loadMyReaderProfile(): Promise<MyReaderProfile | null> {
  if (!supabase) return null;
  const result = await supabase.rpc("get_my_reader_profile");
  if (result.error) throw result.error;
  return (result.data ?? null) as MyReaderProfile | null;
}

/** Takes a finished quest's avatar; the answer is the profile with it in the wardrobe. */
export async function claimReaderQuest(quest: string): Promise<MyReaderProfile> {
  if (!supabase) throw new Error("Rewards need the boks server.");
  const result = await supabase.rpc("claim_reader_quest", { p_quest: quest });
  if (result.error) throw result.error;
  return result.data as MyReaderProfile;
}

/** Puts on an avatar the reader holds, keeping everything else as it is. */
export async function wearReaderAvatar(profile: MyReaderProfile, avatar: string): Promise<MyReaderProfile> {
  return saveMyReaderProfile({
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    place: profile.place ?? "",
    interests: profile.interests ?? "",
    avatar,
    background: profile.background,
  });
}

/** More of a reader's saved lines, older than the last one shown. */
export async function loadReaderQuotes(handle: string, before: string | null, limit = 20): Promise<ReaderProfileQuote[]> {
  if (!supabase) return [];
  const result = await supabase.rpc("get_boks_reader_quotes", { p_handle: handle, p_before: before, p_limit: limit });
  if (result.error) throw result.error;
  return (result.data ?? []) as ReaderProfileQuote[];
}

/** Puts up a background the reader holds (or none: the house one), keeping the rest. */
export async function wearReaderBackground(profile: MyReaderProfile, background: string | null): Promise<MyReaderProfile> {
  return saveMyReaderProfile({
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    place: profile.place ?? "",
    interests: profile.interests ?? "",
    avatar: profile.chosenAvatar ?? profile.avatar,
    background,
  });
}
