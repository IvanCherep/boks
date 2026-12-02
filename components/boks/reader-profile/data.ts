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
