"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Lock, X } from "lucide-react";
import type { MyReaderProfile, ReaderWardrobeItem } from "@/components/boks/client-types";
import { readableBoksError } from "@/lib/boks/errors";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorPhotoAvatar, initialsAvatar, isHouseAvatar, isReaderBackground, readerBackgroundSrc, readerItemName } from "./catalog";
import { saveMyReaderProfile } from "./data";
import {
  fieldFromServerHint,
  readerInterestsMaxLength,
  readerNameMaxLength,
  readerPlaceMaxLength,
  readerProfileProblem,
  type ReaderProfileDraft,
  type ReaderProfileField,
} from "./identity";
import { readerProfileMessages } from "./messages";
import { ReaderAvatar } from "./reader-avatar";

/**
 * The reader profile form, as a dialog over whatever is on screen.
 *
 * - `welcome`: a new account, right after signing up. It cannot be closed,
 *   only completed (or left by signing out).
 * - `invite`: an older account, asked gently (a comment, the You page, the
 *   one-time card). "Later" closes it.
 * - `edit`: the reader changing what they already have.
 *
 * Checked here with the database's own limits, so a reader hears what is wrong
 * at once; the database checks again and its refusal lands on the same field.
 */
export function ReaderProfileEditor({
  handle,
  profile,
  mode,
  onSaved,
  onClose,
  onSignOut,
}: {
  handle: string | null;
  profile: MyReaderProfile | null | undefined;
  mode: "welcome" | "invite" | "edit";
  onSaved: (profile: MyReaderProfile) => void;
  /** Absent in `welcome`: there is no way past the form but through it. */
  onClose?: () => void;
  onSignOut?: () => void;
}) {
  const words = useMessages(readerProfileMessages);
  const language = useUiLanguage();
  const isAuthor = Boolean(profile?.isAuthor);
  const canUseAuthorPhoto = isAuthor && Boolean(profile?.authorPhotoVersion);
  const [draft, setDraft] = useState<ReaderProfileDraft>(() => ({
    firstName: profile?.firstName ?? "",
    lastName: profile?.lastName ?? "",
    place: profile?.place ?? "",
    interests: profile?.interests ?? "",
    // An author who never chose sees their page photo picked.
    // Only what is still held: a reward taken back is not offered as chosen.
    avatar: profile?.avatar ?? initialsAvatar,
    background: profile?.background ?? null,
  }));
  // A locked item tapped: say how it is earned, under its row.
  const [lockedNote, setLockedNote] = useState<{ kind: "avatar" | "background"; text: string } | null>(null);
  const [problemField, setProblemField] = useState<ReaderProfileField | null>(null);
  const [problemText, setProblemText] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const id = useId();
  const closable = mode !== "welcome" && Boolean(onClose);

  useEffect(() => {
    const timer = window.setTimeout(() => formRef.current?.querySelector<HTMLInputElement>("input[type=text], textarea")?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!closable) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onClose?.();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [closable, onClose]);

  function update(patch: Partial<ReaderProfileDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setFailure("");
    if (problemField && Object.keys(patch).includes(problemField)) {
      setProblemField(null);
      setProblemText("");
    }
  }

  function focusField(field: ReaderProfileField) {
    window.setTimeout(() => formRef.current?.querySelector<HTMLElement>(`[name="${field}"]`)?.focus(), 0);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const problem = readerProfileProblem(draft, { isAuthor });
    if (problem) {
      setProblemField(problem.field);
      setProblemText(words.problems[problem.field][problem.kind]);
      focusField(problem.field);
      return;
    }
    setSaving(true);
    setFailure("");
    try {
      const saved = await saveMyReaderProfile(draft);
      onSaved(saved);
    } catch (error) {
      const hint = (error as { hint?: string } | null)?.hint;
      const field = fieldFromServerHint(hint);
      // A reward taken back while the form was open: say it plainly, in the reader's language.
      const message = hint === "reader_profile_avatar" || hint === "reader_profile_background" ? words.itemNotHeld : readableBoksError(error, words.saveFailed);
      if (field) {
        setProblemField(field);
        setProblemText(message);
        focusField(field);
      } else {
        setFailure(message);
      }
    } finally {
      setSaving(false);
    }
  }

  const fieldError = (field: ReaderProfileField) => problemField === field
    ? <p className="reader-profile-form__error" id={`${id}-${field}-error`} role="alert">{problemText}</p>
    : null;
  const describedBy = (field: ReaderProfileField, hint?: string) => [problemField === field ? `${id}-${field}-error` : "", hint ?? ""].filter(Boolean).join(" ") || undefined;
  const previewName = isAuthor ? profile?.authorName ?? "" : [draft.firstName.trim(), draft.lastName.trim()].filter(Boolean).join(" ");
  const title = mode === "welcome" ? words.welcomeTitle : words.formTitle;
  const lead = mode === "welcome" ? words.welcomeLead : mode === "invite" ? words.inviteLead : null;

  // The wardrobe as the database sees it for this account, limited to what
  // this build can draw. Held first, then the rest, locked, in pass order.
  const wardrobe = (profile?.wardrobe ?? []).filter((item) => item.kind === "avatar" ? isHouseAvatar(item.id) : isReaderBackground(item.id));
  const heldAvatars = wardrobe.filter((item) => item.kind === "avatar" && item.held);
  const lockedAvatars = wardrobe.filter((item) => item.kind === "avatar" && !item.held);
  const heldBackgrounds = wardrobe.filter((item) => item.kind === "background" && item.held);
  const lockedBackgrounds = wardrobe.filter((item) => item.kind === "background" && !item.held);
  const avatarChoices: { id: string | null; label: string }[] = [
    ...(canUseAuthorPhoto ? [{ id: authorPhotoAvatar, label: words.authorPhoto }] : []),
    { id: initialsAvatar, label: words.noAvatar },
    ...heldAvatars.map((item) => ({ id: item.id, label: readerItemName(item.id, language) })),
  ];
  const howToGet = (item: ReaderWardrobeItem) => item.tier === "quest"
    ? words.lockedQuest
    : item.tier === "gift"
    ? words.lockedGift
    : item.passLevel ? words.lockedPass(item.passLevel, item.tier === "pass_paid") : words.lockedSoon;
  const showLocked = (item: ReaderWardrobeItem) => setLockedNote({ kind: item.kind, text: `${readerItemName(item.id, language)}: ${howToGet(item)}` });
  const lockedButton = (item: ReaderWardrobeItem, picture: ReactNode) => (
    <button
      key={item.id}
      type="button"
      aria-disabled="true"
      aria-label={`${readerItemName(item.id, language)}. ${howToGet(item)}`}
      title={howToGet(item)}
      className={`reader-profile-form__${item.kind === "avatar" ? "avatar" : "background"} is-locked`}
      onClick={() => showLocked(item)}
    >
      {picture}
      <i className="reader-profile-form__lock" aria-hidden="true"><Lock /></i>
    </button>
  );

  if (typeof document === "undefined") return null;
  // Above everything, outside any sheet's transform or inert region.
  return createPortal(
    <div
      className="reader-profile-editor-scrim"
      onClick={(event) => { if (closable && event.target === event.currentTarget) onClose?.(); }}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <section className={`reader-profile-editor reader-profile-editor--${mode}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
        <header className="reader-profile-editor__head">
          <h2 id={`${id}-title`}>{title}</h2>
          {closable && <button type="button" className="reader-profile-editor__close" onClick={onClose} aria-label={words.later}><X aria-hidden="true" /></button>}
        </header>
        {lead && <p className="reader-profile-editor__lead">{lead}</p>}

        <form ref={formRef} className="reader-profile-form" onSubmit={submit} noValidate>
          <div className={`reader-profile-form__preview${draft.background ? " has-background" : ""}`} aria-hidden="true"
            style={draft.background ? { backgroundImage: `url(${readerBackgroundSrc(draft.background).thumb})` } : undefined}>
            <ReaderAvatar size="large" look={{ handle, displayName: previewName, avatar: draft.avatar, photoVersion: profile?.authorPhotoVersion }} />
            <span translate="no">{previewName || (handle ? `@${handle}` : "")}</span>
          </div>

          <fieldset className="reader-profile-form__avatars">
            <legend>{words.avatar}</legend>
            <div role="radiogroup" aria-label={words.avatar}>
              {avatarChoices.map((choice) => {
                const selected = draft.avatar === choice.id;
                return (
                  <button
                    key={choice.id ?? "none"}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={choice.label}
                    title={choice.label}
                    className={`reader-profile-form__avatar${selected ? " is-selected" : ""}`}
                    onClick={() => { setLockedNote(null); update({ avatar: choice.id }); }}
                  >
                    <ReaderAvatar size="small" look={{ handle, displayName: previewName, avatar: choice.id, photoVersion: profile?.authorPhotoVersion }} />
                    {selected && <i aria-hidden="true"><Check /></i>}
                  </button>
                );
              })}
            </div>
            {lockedAvatars.length > 0 && (
              <div className="reader-profile-form__locked" aria-label={words.lockedRow}>
                {lockedAvatars.map((item) => lockedButton(item, <ReaderAvatar size="small" look={{ handle, displayName: previewName, avatar: item.id }} />))}
              </div>
            )}
            {lockedNote?.kind === "avatar" && <p className="reader-profile-form__locked-note" role="status">{lockedNote.text}</p>}
          </fieldset>

          <fieldset className="reader-profile-form__backgrounds">
            <legend>{words.background}</legend>
            <div role="radiogroup" aria-label={words.background}>
              {[{ id: null as string | null, label: words.houseBackground }, ...heldBackgrounds.map((item) => ({ id: item.id as string | null, label: readerItemName(item.id, language) }))].map((choice) => {
                const selected = draft.background === choice.id;
                return (
                  <button
                    key={choice.id ?? "house"}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={choice.label}
                    title={choice.label}
                    className={`reader-profile-form__background${selected ? " is-selected" : ""}`}
                    onClick={() => { setLockedNote(null); update({ background: choice.id }); }}
                  >
                    {choice.id
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={readerBackgroundSrc(choice.id).thumb} alt="" loading="lazy" decoding="async" />
                      : <span className="reader-profile-form__house-background" />}
                    {selected && <i aria-hidden="true"><Check /></i>}
                  </button>
                );
              })}
              {lockedBackgrounds.map((item) => lockedButton(item,
                // eslint-disable-next-line @next/next/no-img-element
                <img src={readerBackgroundSrc(item.id).thumb} alt="" loading="lazy" decoding="async" />))}
            </div>
            {lockedNote?.kind === "background" && <p className="reader-profile-form__locked-note" role="status">{lockedNote.text}</p>}
          </fieldset>

          {isAuthor ? (
            <div className="reader-profile-form__author-name">
              <span>{words.authorName}</span>
              <strong translate="no">{profile?.authorName}</strong>
              <small>{words.authorNameNote}</small>
            </div>
          ) : (
            <div className="reader-profile-form__names">
              <label className="reader-profile-form__field">
                <span>{words.firstName}</span>
                <input type="text" name="firstName" autoComplete="given-name" maxLength={readerNameMaxLength + 10} value={draft.firstName}
                  aria-invalid={problemField === "firstName"} aria-describedby={describedBy("firstName")} onChange={(event) => update({ firstName: event.target.value })} />
                {fieldError("firstName")}
              </label>
              <label className="reader-profile-form__field">
                <span>{words.lastName}</span>
                <input type="text" name="lastName" autoComplete="family-name" maxLength={readerNameMaxLength + 10} value={draft.lastName}
                  aria-invalid={problemField === "lastName"} aria-describedby={describedBy("lastName")} onChange={(event) => update({ lastName: event.target.value })} />
                {fieldError("lastName")}
              </label>
            </div>
          )}

          <label className="reader-profile-form__field">
            <span>{words.place}</span>
            <input type="text" name="place" autoComplete="address-level2" maxLength={readerPlaceMaxLength + 10} placeholder={words.placeExample} value={draft.place}
              aria-invalid={problemField === "place"} aria-describedby={describedBy("place", `${id}-place-hint`)} onChange={(event) => update({ place: event.target.value })} />
            <small id={`${id}-place-hint`}>{words.placeHint}</small>
            {fieldError("place")}
          </label>

          <label className="reader-profile-form__field">
            <span>{words.interestsLabel}<em>{words.optional}</em></span>
            <textarea name="interests" rows={3} maxLength={readerInterestsMaxLength + 20} placeholder={words.interestsExample} value={draft.interests}
              aria-invalid={problemField === "interests"} aria-describedby={describedBy("interests", `${id}-interests-count`)} onChange={(event) => update({ interests: event.target.value })} />
            <small id={`${id}-interests-count`} className={draft.interests.trim().length > readerInterestsMaxLength ? "is-over" : ""}>{draft.interests.trim().length} / {readerInterestsMaxLength}</small>
            {fieldError("interests")}
          </label>

          {failure && <p className="reader-profile-form__error" role="alert">{failure}</p>}
          <button type="submit" className="reader-profile-form__save" disabled={saving}>{saving ? words.saving : words.save}</button>
          {mode === "invite" && onClose && <button type="button" className="reader-profile-form__later" onClick={onClose}>{words.later}</button>}
          {mode === "welcome" && onSignOut && <button type="button" className="reader-profile-form__later" onClick={onSignOut}>{words.signOut}</button>}
          <p className="reader-profile-form__note">{words.publicNote}</p>
        </form>
      </section>
    </div>,
    document.body,
  );
}
