"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MyAuthorPage } from "@/components/boks/client-types";
import { checkMyHandle, requestProfilePhoto } from "@/components/boks/author-cabinet/cabinet-data";
import { authorInitials } from "@/components/boks/author-rings";
import { authorShareLabel, authorShareLabelPrefix } from "@/lib/boks/share-link";
import { loadMyAuthorPage, saveMyAuthorPage, updateBoksProfile } from "@/components/boks/supabase-browser-data";
import { editorialPath } from "@/lib/boks/author/cabinet-route";
import { describeBoksHandleProblem } from "@/lib/boks/contracts";
import "@/app/author-profile.css";
import { readableBoksError } from "@/lib/boks/errors";
import { photoAcceptedTypes, photoProblem, type PhotoProblem } from "@/lib/boks/author/author-photo";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import type { CabinetWords } from "./messages";
import { Icon, Sheet, type ToastAction } from "./ui";

export type ProfileView = "profile-preview";
type PhotoRequest = { file: File; url: string };

const nameLimit = 60;
const cleanName = (value: string) => value.trim().replace(/\s+/g, " ");
const nameLength = (value: string) => Array.from(cleanName(value)).length;

export function photoUrl(handle: string, version: number | null | undefined) {
  return version ? `/a/${handle}/photo?v=${version}` : null;
}

export function useProfileEditor({
  w,
  language,
  enabled,
  go,
  toast,
}: {
  w: CabinetWords;
  language: UiLanguage;
  /** A signed-in author: the page is loaded once there is one. */
  enabled: boolean;
  go: (view: ProfileView | "my-page") => void;
  toast: (text: string, action?: ToastAction) => void;
}) {
  const [saved, setSaved] = useState<MyAuthorPage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState<string | null>(null);
  /** What the database says of the address being typed (`check_my_handle`): free, mine, or why not. */
  const [taken, setTaken] = useState<{ address: string; status: string } | "failed" | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [photo, setPhoto] = useState<PhotoRequest | null>(null);
  const [photoState, setPhotoState] = useState<"idle" | "loading" | "sending">("idle");
  const [photoError, setPhotoError] = useState<PhotoProblem | "photoFailed" | null>(null);
  const [sheet, setSheet] = useState<null | { leave: () => void }>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const fileTicket = useRef(0);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const page = await loadMyAuthorPage();
      setSaved(page);
      setAddress(null);
      setName(page.name ?? "");
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [enabled, load]);

  const handle = saved?.handle ?? "";
  const savedName = saved?.name ?? "";
  const valid = nameLength(name) <= nameLimit;
  const editingAddress = address !== null;
  const addressChanged = editingAddress && address !== handle;
  const profileChanged = cleanName(name) !== cleanName(savedName);
  const dirty = profileChanged || addressChanged;
  const locked = saveState === "saving" || photoState === "loading" || photoState === "sending";
  const unsaved = dirty || photo !== null || photoState === "loading";

  // Asked once the author stops typing, never on each keystroke.
  const formatProblem = addressChanged ? describeBoksHandleProblem(address, language) : null;
  useEffect(() => {
    if (!addressChanged || formatProblem) return;
    let active = true;
    const timer = window.setTimeout(() => {
      checkMyHandle(address).then(
        status => { if (active) setTaken({ address, status }); },
        () => { if (active) setTaken("failed"); },
      );
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [address, addressChanged, formatProblem]);
  const known = taken !== "failed" && taken?.address === address ? taken.status : null;
  const addressProblem = !addressChanged ? null :
    formatProblem ||
    (taken === "failed" ? w.addressFailed : known && known !== "free" && known !== "mine" ? w.addressTaken : null);
  const checking = addressChanged && !known && taken !== "failed" && !addressProblem;
  const canSave = dirty && valid && !addressProblem && !checking && !locked && !photo;

  function identity(useDraft: boolean) {
    const shownName = cleanName(useDraft ? name : savedName);
    const shownPhoto = saved?.photo ? `data:image/jpeg;base64,${saved.photo}` : photoUrl(handle, saved?.photoVersion);
    const initials = shownName ? authorInitials(shownName, handle) : authorInitials("", handle).slice(0, 1);
    return { name: shownName, photo: shownPhoto, initials: initials || "b",
      handle: useDraft && address && !addressProblem && !checking ? address : handle };
  }

  // Leaving with changes asks first; so does closing the tab.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => () => { fileTicket.current++; }, []);

  function cancelPhoto() {
    fileTicket.current++;
    setPhoto(null);
    setPhotoError(null);
    setPhotoState("idle");
  }

  function discard() {
    cancelPhoto();
    setAddress(null);
    setName(savedName);
    setSaveState("idle");
  }

  /** Asked before leaving the editor: true when it may go now. */
  function requestLeave(leave: () => void) {
    if (locked) return false;
    if (!unsaved) return true;
    setSheet({ leave });
    return false;
  }

  async function receiveFile(file?: File) {
    if (!file || locked) return;
    const problem = photoProblem(file);
    setPhotoError(problem);
    setPhotoState(problem ? "idle" : "loading");
    if (problem) return;
    const ticket = ++fileTicket.current;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("Empty image.");
      if (fileTicket.current === ticket) setPhoto({ file, url });
      else URL.revokeObjectURL(url);
    } catch {
      URL.revokeObjectURL(url);
      if (fileTicket.current === ticket) setPhotoError("badImage");
    } finally {
      if (fileTicket.current === ticket) setPhotoState("idle");
    }
  }

  async function sendPhoto() {
    if (!photo || locked || (photoError && photoError !== "photoFailed")) return;
    setPhotoState("sending");
    setPhotoError(null);
    try {
      await requestProfilePhoto(photo.file, w.photoRequest);
      setPhoto(null);
      setPhotoState("idle");
      toast(w.photoSent, {
        label: w.openChat, href: editorialPath(), target: dirty ? "_blank" : undefined, closeLabel: w.close,
      });
    } catch {
      setPhotoState("idle");
      setPhotoError("photoFailed");
    }
  }

  async function save(onSaved: () => void) {
    if (!canSave || !saved) return;
    setSaveState("saving");
    setSaveError("");
    try {
      // The name on the page, then the address (the account's @name) when it changed.
      let next = profileChanged ? await saveMyAuthorPage({ name: cleanName(name), photo: "keep", version: saved.version }) : saved;
      if (addressChanged && address) {
        await updateBoksProfile({ handle: address });
        next = await loadMyAuthorPage();
      }
      setSaved(next);
      setAddress(null);
      setName(next.name ?? "");
      setSaveState("idle");
      toast(w.savedToast);
      onSaved();
    } catch (error) {
      // The address could have been claimed in another tab after the check.
      if (address && /taken|reserved/i.test(String((error as { message?: string })?.message ?? ""))) {
        setTaken({ address, status: "account" });
        setSaveState("idle");
        return;
      }
      setSaveState("error");
      setSaveError(readableBoksError(error, w.saveErrorHint, language));
    }
  }

  const picker = (
    <input
      ref={fileInput}
      type="file"
      accept={photoAcceptedTypes.join(",")}
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        void receiveFile(file);
      }}
    />
  );

  function EditView({ closed, onShare, onSaved }: {
    closed: string | null;
    onShare?: () => void;
    onSaved: () => void;
  }) {
    if (!saved) return <div role="status" className="desk-note">
      {loadFailed ? w.pageLoadFailed : w.loading}
      {loadFailed && <button type="button" className="btn" onClick={() => void load()}>{w.retry}</button>}
    </div>;

    const person = identity(true);
    const pageAddress = authorShareLabel(handle);
    const portrait = photo?.url || person.photo;
    const hint = addressProblem || (checking ? w.addressChecking : addressChanged ? w.addressFree : w.addressHint);
    const hintClass = addressProblem ? "pf-error" : addressChanged && !checking ? "pf-free" : "pf-note";
    return (
      <>
        <header className="pf-heading">
          <h1>{w.pageTitle}<span className="au-period">.</span></h1>
          <div className="pf-tools">
            <button className="pf-view" type="button" disabled={locked} onClick={() => go("profile-preview")}>
              <Icon name="eye" />{w.readerView}
            </button>
            {onShare && <button className="pf-share" type="button" aria-label={w.sharePage} disabled={locked} onClick={onShare}>
              <Icon name="share" /><span>{w.sharePage}</span>
            </button>}
          </div>
        </header>
        {closed && <p className="pf-closed">{closed}</p>}
        <form className="pf-editor" onSubmit={event => { event.preventDefault(); void save(onSaved); }}>
          <div className="pf-photo-wrap">
            <button type="button" className="pf-photo" disabled={locked} onClick={() => fileInput.current?.click()}>
              <span className={"pf-picture" + (photo ? " is-request" : "")} aria-hidden="true">
                {portrait ? <img src={portrait} alt="" /> : person.initials}
              </span>
              <span className="pf-photo-action"><Icon name="camera" />{photo ? w.chooseAnother : w.uploadPhoto}</span>
            </button>
            {picker}
          </div>
          {photo ? (
            <section className="pf-request" aria-labelledby="pf-request-title">
              <h2 id="pf-request-title">{w.newPhoto}</h2>
              <p role="status">{w.photoConfirm}</p>
              <div className="pf-actions">
                <button type="button" className="pf-save" disabled={locked || Boolean(photoError && photoError !== "photoFailed")}
                  onClick={() => void sendPhoto()}>{photoState === "sending" ? w.photoSending : w.photoSend}</button>
                <button type="button" className="pf-reset" disabled={locked} onClick={cancelPhoto}>{w.cancel}</button>
              </div>
            </section>
          ) : (
            <div className="pf-fields">
              <div className="pf-field">
                <label htmlFor="pe-name">{w.pageName}</label>
                <input id="pe-name" name="public-name" autoComplete="name" value={name} placeholder={"@" + (person.handle || handle)}
                  aria-invalid={!valid} aria-describedby={!valid ? "pe-name-error" : undefined} disabled={locked}
                  onChange={event => { setName(event.target.value); setSaveState("idle"); }} />
                {!valid && <p id="pe-name-error" className="pf-error" role="alert">{w.nameLong}</p>}
              </div>
              <div className="pf-field">
                <div className="pf-address-label">
                  <label htmlFor="pe-address">{w.pageAddress}</label>
                  <button type="button" disabled={locked} aria-expanded={address !== null}
                    onClick={() => { setSaveState("idle"); setAddress(address === null ? handle : null); }}>
                    {address === null ? w.editAddress : address === handle ? w.cancel : w.resetAddress}
                  </button>
                </div>
                {address !== null ? <>
                  <div className={"pf-address is-editing" + (addressProblem ? " is-invalid" : "")}>
                    <span aria-hidden="true">{authorShareLabelPrefix()}</span>
                    <input key="edit" id="pe-address" value={address} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off"
                      spellCheck={false} disabled={locked} aria-invalid={Boolean(addressProblem)}
                      aria-describedby="pe-handle-hint"
                      onChange={event => { setAddress(event.target.value.trim().replace(/^@+/, "").toLowerCase()); setSaveState("idle"); }} />
                  </div>
                  <span id="pe-handle-hint" role="status" className={hintClass}>{hint}</span>
                </> : <div className="pf-address">
                  <input key="link" id="pe-address" value={pageAddress} readOnly onFocus={event => event.currentTarget.select()} />
                  {!closed && handle && <button type="button" aria-label={w.copy} onClick={async event => {
                    const input = event.currentTarget.previousElementSibling as HTMLInputElement;
                    try { await navigator.clipboard.writeText("https://" + pageAddress); toast(w.copied); }
                    catch { input.focus(); input.select(); }
                  }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                      <rect x="8" y="8" width="13" height="13" rx="2.6"/><path d="M15.8 5v-.2A2.3 2.3 0 0 0 13.5 2.5H5A2.5 2.5 0 0 0 2.5 5v8.5A2.3 2.3 0 0 0 4.8 16H5" strokeLinecap="round"/>
                    </svg>
                  </button>}
                </div>}
              </div>
              {saveState === "error" && <p className="pf-error" role="alert">{saveError || w.saveErrorHint}</p>}
              {(dirty || editingAddress) && <div className="pf-actions">
                {profileChanged && <button type="button" className="pf-reset" disabled={locked} onClick={discard}>{w.cancel}</button>}
                <button type="submit" className="pf-save" disabled={!canSave}>
                  {saveState === "saving" ? w.saving : w.save}
                </button>
              </div>}
            </div>
          )}
          {photoState === "loading" && <p className="pf-feedback pf-note" role="status">{w.loadingPhoto}</p>}
          {photoError && <p className="pf-feedback pf-error" role="alert">{w[photoError]}</p>}
        </form>
      </>
    );
  }

  const sheetNode = sheet ? (
    <Sheet title={w.leaveTitle} closeLabel={w.close} onClose={() => setSheet(null)}>
      <p>{w.leaveBody}</p>
      <div className="pe-leave-actions">
        <button type="button" className="btn btn-light" onClick={() => setSheet(null)}>
          {w.stay}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            const leave = sheet.leave;
            discard();
            setSheet(null);
            leave();
          }}
        >
          {w.discard}
        </button>
      </div>
    </Sheet>
  ) : null;

  return {
    saved,
    /** Read the page again (after an invitation is accepted or the address changes). */
    reload: load,
    identity,
    unsaved,
    requestLeave,
    editAddress: setAddress,
    renderEditor: EditView,
    sheet: sheetNode,
  };
}
