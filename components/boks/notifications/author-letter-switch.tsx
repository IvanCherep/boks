"use client";

import { useEffect, useState } from "react";
import { useMessages } from "../ui-language";
import { notificationMessages } from "./messages";
import { loadNotificationPreferences, saveNotificationPreferences, type NotificationPreferences } from "./data";
import { notificationSettingsPath } from "@/lib/boks/notifications/links";

/** The author's daily letter, switched from the Workshop; every other letter lives in the reader's settings. */
export function AuthorLetterSwitch() {
  const words = useMessages(notificationMessages);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadNotificationPreferences().then((loaded) => active && setPreferences(loaded), () => undefined);
    return () => { active = false; };
  }, []);

  if (!preferences) return null;

  async function toggle(on: boolean) {
    if (!preferences) return;
    const before = preferences;
    setPreferences({ ...preferences, dailyAuthor: on });
    setSaving(true);
    setError("");
    try {
      setPreferences(await saveNotificationPreferences({ ...preferences, dailyAuthor: on }));
    } catch {
      setPreferences(before);
      setError(words.failed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="desk-section desk-letters">
      <h2 className="desk-h2">{words.authorEntry}</h2>
      <label className="desk-letters-row">
        <input type="checkbox" checked={preferences.dailyAuthor} disabled={saving} onChange={(event) => void toggle(event.target.checked)} />
        <span>
          <strong>{words.dailyAuthor}</strong>
          <small>{preferences.dailyAuthor ? words.authorEntryOn : words.authorEntryOff}</small>
        </span>
      </label>
      <a className="desk-letters-all" href={notificationSettingsPath}>{words.title}: {words.entryDetail.toLowerCase()}</a>
      {error ? <p role="alert" className="desk-letters-error">{error}</p> : null}
    </section>
  );
}
