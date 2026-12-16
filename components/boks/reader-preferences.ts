"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { currentUiLanguage, setUiLanguagePreference, useUiLanguage } from "@/components/boks/ui-language";

export type ReaderPreferences = { locale: "en" | "ru"; textScale: number; lineHeight: number };
export const readerPreferencesKey = "boks-reader-preferences";
const changedEvent = "boks-reader-preferences-change";
const defaults: ReaderPreferences = { locale: "en", textScale: 1, lineHeight: 1.65 };
let cachedRaw: string | null | undefined;
let cachedPreferences = defaults;

/**
 * The ranges of the reading settings (redesign v130): text 80-140 %, line
 * spacing 130-210 %, both by 5 %. Every value the earlier controls saved
 * (85-135 % by tens; 1.5, 1.65, 2.1) lies inside and on the grid.
 */
export const readingRanges = {
  textScale: { min: 0.8, max: 1.4, step: 0.05, initial: 1 },
  lineHeight: { min: 1.3, max: 2.1, step: 0.05, initial: 1.65 },
} as const;

/** A setting moved to its range and onto the 5 % grid, without floating-point dust. */
export function readingValue(key: keyof typeof readingRanges, value: unknown): number {
  const { min, max, step, initial } = readingRanges[key];
  if (typeof value !== "number" || !Number.isFinite(value)) return initial;
  const steps = Math.round(1 / step);
  return Math.round(Math.max(min, Math.min(max, value)) * steps) / steps;
}

/** Device preferences only; these never change the languages offered by the feed. */
export function parseReaderPreferences(value: unknown): ReaderPreferences {
  const input = value && typeof value === "object" ? value as Partial<ReaderPreferences> : {};
  return {
    locale: input.locale === "ru" ? "ru" : "en",
    textScale: readingValue("textScale", input.textScale),
    lineHeight: readingValue("lineHeight", input.lineHeight),
  };
}

function readPreferences() {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(readerPreferencesKey);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try { cachedPreferences = parseReaderPreferences(raw ? JSON.parse(raw) : null); }
      catch { cachedPreferences = defaults; }
    }
  } catch { /* A blocked store must not prevent reading or this visit's choices. */ }
  return cachedPreferences;
}

function applyPreferences(preferences: ReaderPreferences) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = preferences.locale;
  document.documentElement.style.setProperty("--reader-text-scale", String(preferences.textScale));
  document.documentElement.style.setProperty("--reader-line-height", String(preferences.lineHeight));
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === readerPreferencesKey || event.key === null) listener();
  };
  window.addEventListener(changedEvent, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changedEvent, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function updateReaderPreferences(patch: Partial<ReaderPreferences>) {
  if (patch.locale) setUiLanguagePreference(patch.locale);
  const preferences = parseReaderPreferences({ ...readPreferences(), ...patch });
  cachedPreferences = preferences;
  const raw = JSON.stringify(preferences);
  try { window.localStorage.setItem(readerPreferencesKey, raw); cachedRaw = raw; } catch { /* Keep this visit's choice. */ }
  applyPreferences({ ...preferences, locale: currentUiLanguage() });
  window.dispatchEvent(new Event(changedEvent));
}

export function useReaderPreferences() {
  const stored = useSyncExternalStore(subscribe, readPreferences, () => defaults);
  const locale = useUiLanguage();
  const preferences = useMemo(() => ({ ...stored, locale }), [stored, locale]);
  useEffect(() => applyPreferences(preferences), [preferences]);
  return {
    preferences,
    updatePreferences: updateReaderPreferences,
    t: (english: string, russian: string) => preferences.locale === "ru" ? russian : english,
  };
}
