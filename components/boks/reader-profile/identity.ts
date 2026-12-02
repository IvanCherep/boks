import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import { authorPhotoAvatar, houseAvatarSrc, isHouseAvatar } from "./catalog";

/**
 * What a reader is called and how they look, in one place for every surface
 * (comments, the You page, the reader's page). The database decides; these
 * helpers only read its answer and check a draft before it is sent, with the
 * same limits as `save_my_reader_profile`.
 */

export const readerNameMaxLength = 40;
export const readerPlaceMaxLength = 80;
export const readerInterestsMaxLength = 280;

/** Who to draw: the fields every avatar call site has. */
export type ReaderLook = {
  handle: string | null | undefined;
  displayName?: string | null;
  avatar?: string | null;
  photoVersion?: number | null;
};

/** The picture's address, or null for initials. Size picks the file, not CSS. */
export function readerAvatarSrc(look: ReaderLook, size: "small" | "large") {
  if (look.avatar === authorPhotoAvatar) {
    return look.handle ? authorPhotoPath(look.handle, look.photoVersion, size === "small" ? "s" : "l") : null;
  }
  return isHouseAvatar(look.avatar) ? houseAvatarSrc(look.avatar, size) : null;
}

/** One or two letters: the name's words, else the handle's first letter. */
export function readerInitials(look: Pick<ReaderLook, "handle" | "displayName">) {
  const words = (look.displayName ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length) return words.slice(0, 2).map((word) => word[0]!.toLocaleUpperCase()).join("");
  return (look.handle ?? "").replace(/^@+/, "")[0]?.toUpperCase() ?? "";
}

/** The name a comment is signed with, falling back to the @handle. */
export function readerSignature(look: Pick<ReaderLook, "handle" | "displayName">) {
  const name = look.displayName?.trim();
  if (name) return name;
  const handle = (look.handle ?? "").replace(/^@+/, "");
  return handle ? `@${handle}` : "";
}

export function readerProfilePath(handle: string) {
  return `/r/${encodeURIComponent(handle.replace(/^@+/, "").toLowerCase())}`;
}

export type ReaderProfileDraft = {
  firstName: string;
  lastName: string;
  place: string;
  interests: string;
  avatar: string | null;
  background: string | null;
};

export type ReaderProfileField = "firstName" | "lastName" | "place" | "interests";
export type ReaderProfileProblem = { field: ReaderProfileField; kind: "missing" | "letters" | "length" | "markup" | "short" };

const nameProblem = /[<>@#$%^&*_=+{}|\\/:;"!?\d\p{Cc}]/u;

/** Trimmed, inner runs of spaces made one: what the database stores. */
export function tidyLine(value: string) {
  return value.replace(/[ \t]+/g, " ").trim();
}

export function tidyParagraph(value: string) {
  return value.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * The first thing wrong with a draft, in the order the form shows the fields,
 * or null. An author signs with their page's name, so their name fields are
 * never required; the place is asked of everyone.
 */
export function readerProfileProblem(draft: ReaderProfileDraft, { isAuthor }: { isAuthor: boolean }): ReaderProfileProblem | null {
  const first = tidyLine(draft.firstName);
  const last = tidyLine(draft.lastName);
  const place = tidyLine(draft.place);
  const interests = tidyParagraph(draft.interests);
  if (!isAuthor || first || last) {
    for (const [field, value] of [["firstName", first], ["lastName", last]] as const) {
      if (!value && !isAuthor) return { field, kind: "missing" };
      if (value.length > readerNameMaxLength) return { field, kind: "length" };
      if (nameProblem.test(value)) return { field, kind: "letters" };
      // A word, not a dash or a lone initial standing in for one (as the database checks).
      if (value && (value.length < 2 || !/\p{L}/u.test(value))) return { field, kind: "short" };
    }
  }
  if (!place) return { field: "place", kind: "missing" };
  if (place && (place.length < 2 || place.length > readerPlaceMaxLength)) return { field: "place", kind: "length" };
  if (/[<>]/.test(place)) return { field: "place", kind: "markup" };
  if (!/\p{L}/u.test(place)) return { field: "place", kind: "letters" };
  if (interests.length > readerInterestsMaxLength) return { field: "interests", kind: "length" };
  if (/[<>]/.test(interests)) return { field: "interests", kind: "markup" };
  return null;
}

/** Which field a refusal from the database is about (`hint` of the error). */
export function fieldFromServerHint(hint: string | null | undefined): ReaderProfileField | null {
  switch (hint) {
    case "reader_profile_first_name": return "firstName";
    case "reader_profile_last_name": return "lastName";
    case "reader_profile_place": return "place";
    case "reader_profile_interests": return "interests";
    default: return null;
  }
}

/** The error a comment gets when its writer has no name yet. */
export function isIncompleteProfileError(error: unknown) {
  return Boolean(error && typeof error === "object" && (error as { hint?: unknown }).hint === "reader_profile_incomplete");
}
