"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Heart, MessageCircle, Newspaper, PenLine } from "lucide-react";
import { useMessages } from "../ui-language";
import { notificationMessages } from "./messages";
import { loadNotificationPreferences, saveNotificationPreferences, type NotificationPreferences } from "./data";

type Key = "dailyAuthor" | "dailyReader" | "weekly" | "platformNews";

/** The account's letters, one switch each. Saved on every tap; the server's answer is the truth. */
export function NotificationSettings({ email, only }: { email?: string | null; only?: Key[] }) {
  const words = useMessages(notificationMessages);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [saving, setSaving] = useState<Key | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadNotificationPreferences().then((loaded) => active && setPreferences(loaded), () => active && setError(words.failed));
    return () => { active = false; };
  }, [words.failed]);

  async function toggle(key: Key) {
    if (!preferences || saving) return;
    const before = preferences;
    const next = { ...preferences, [key]: !preferences[key] };
    setPreferences(next);
    setSaving(key);
    setError("");
    try {
      setPreferences(await saveNotificationPreferences(next));
    } catch {
      setPreferences(before);
      setError(words.failed);
    } finally {
      setSaving(null);
    }
  }

  if (!preferences) return <p className="social-note">{error || words.loading}</p>;

  const row = (key: Key, label: string, detail: string, icon: ReactNode) => {
    if (only && !only.includes(key)) return null;
    const on = preferences[key];
    return <button key={key} type="button" role="switch" className={on ? "is-selected" : ""} aria-checked={on} disabled={saving === key} onClick={() => void toggle(key)}>
      <span aria-hidden="true">{icon}</span>
      <span><strong>{label}</strong><small>{detail}</small></span>
      <i>{on && <Check />}</i>
    </button>;
  };

  return <>
    {email && !only && <p className="social-muted">{words.intro} <strong translate="no">{email}</strong>.</p>}
    {!only && <span className="social-eyebrow you-section-label">{words.daily}</span>}
    <div className="you-reading-languages notification-switches">
      {row("dailyReader", words.dailyReader, words.dailyReaderDetail, <MessageCircle />)}
      {preferences.isAuthor && row("dailyAuthor", words.dailyAuthor, words.dailyAuthorDetail, <PenLine />)}
    </div>
    {!only && <>
      <span className="social-eyebrow you-section-label">{words.other}</span>
      <div className="you-reading-languages notification-switches">
        {row("weekly", words.weekly, words.weeklyDetail, <Heart />)}
        {row("platformNews", words.platformNews, words.platformNewsDetail, <Newspaper />)}
      </div>
    </>}
    {error && <p role="alert" className="social-note">{error}</p>}
  </>;
}

