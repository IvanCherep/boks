import type { MyReaderProfile } from "@/components/boks/client-types";
import { authorPhotoAvatar, initialsAvatar, isHouseAvatar, isReaderBackground, readerItemName } from "./catalog";

/**
 * What a reader may put on (ADR 0018): the one list behind the form and «Моя
 * коллекция». Only what the account holds. The database sends nothing else to a
 * reader, and `held` is read here as well, so an older answer shows no more.
 */
type Words = { authorPhoto: string; noAvatar: string; houseBackground: string };

const held = (profile: MyReaderProfile | null | undefined, kind: "avatar" | "background") =>
  (profile?.wardrobe ?? []).filter((item) => item.held && item.kind === kind && (kind === "avatar" ? isHouseAvatar(item.id) : isReaderBackground(item.id)));

/** Initials and, for an author with a public page, their photo; then every avatar held. */
export function avatarChoices(profile: MyReaderProfile | null | undefined, words: Words, language: "en" | "ru"): { id: string; label: string }[] {
  return [
    ...(profile?.isAuthor && profile.authorPhotoVersion ? [{ id: authorPhotoAvatar, label: words.authorPhoto }] : []),
    { id: initialsAvatar, label: words.noAvatar },
    ...held(profile, "avatar").map((item) => ({ id: item.id, label: readerItemName(item.id, language) })),
  ];
}

/** The backgrounds held, after "none"; empty while there is nothing to choose between. */
export function backgroundChoices(profile: MyReaderProfile | null | undefined, words: Words, language: "en" | "ru"): { id: string | null; label: string }[] {
  const items = held(profile, "background");
  return items.length ? [{ id: null, label: words.houseBackground }, ...items.map((item) => ({ id: item.id, label: readerItemName(item.id, language) }))] : [];
}
