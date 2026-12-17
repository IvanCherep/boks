"use client";

import { Minus, Plus } from "lucide-react";
import { readingRanges, readingValue, useReaderPreferences } from "@/components/boks/reader-preferences";
import { setUiLanguagePreference, useMessages, useUiLanguagePreference } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";

const languageMessages = defineMessages({ system: "Use device language" }, { ru: { system: "Как на устройстве" } });
const spacingMessages = defineMessages(
  { tighter: "Less space between lines", wider: "More space between lines" },
  { ru: { tighter: "Уменьшить интервал", wider: "Увеличить интервал" } }
);

/** 1.65 → "165%". */
const percent = (value: number) => `${Math.round(value * 100)}%`;

/**
 * The two reading settings of the You page, each the body of its own dialog
 * there: the app's language, and the size and spacing of the text with a live
 * sample. Both apply at once and are saved on this device.
 */
export function ReaderPreferenceControls({ page }: { page: "app-language" | "typography" }) {
  const { preferences, updatePreferences, t } = useReaderPreferences();
  const languagePreference = useUiLanguagePreference();
  const languageWords = useMessages(languageMessages);
  const spacingWords = useMessages(spacingMessages);
  if (page === "app-language") return <>
    <p className="you-sheet__note">{t("Menus and buttons. Your boks stay in their original language.", "Меню и кнопки. Боки остаются на языке оригинала.")}</p>
    <fieldset className="you-choices">
      <legend className="sr-only">{t("App language", "Язык приложения")}</legend>
      {([["ru", "Русский"], ["en", "English"], ["system", languageWords.system]] as const).map(([value, label]) => <label key={value}>
        <input type="radio" name="boks-app-locale" value={value} checked={languagePreference === value} onChange={() => value === "system" ? setUiLanguagePreference("system") : updatePreferences({ locale: value })} />
        <span lang={value === "system" ? undefined : value}>{label}</span>
        <i aria-hidden="true" />
      </label>)}
    </fieldset>
  </>;
  const changed = preferences.textScale !== readingRanges.textScale.initial || preferences.lineHeight !== readingRanges.lineHeight.initial;
  return <>
    <div className="you-type-sample">
      <p style={{ fontSize: `${19 * preferences.textScale}px`, lineHeight: preferences.lineHeight }}>
        {t("“Hope” is the thing with feathers —\nThat perches in the soul —", "Белеет парус одинокий\nВ тумане моря голубом!..")}
      </p>
      <span>{t("Emily Dickinson", "Михаил Лермонтов")}</span>
    </div>
    <div className="you-stepper">
      <strong>{t("Text size", "Размер текста")}</strong>
      <span>
        <button type="button" disabled={preferences.textScale <= readingRanges.textScale.min} aria-label={t("Smaller text", "Уменьшить текст")} onClick={() => updatePreferences({ textScale: readingValue("textScale", preferences.textScale - readingRanges.textScale.step) })}><Minus /></button>
        <output aria-live="polite">{percent(preferences.textScale)}</output>
        <button type="button" disabled={preferences.textScale >= readingRanges.textScale.max} aria-label={t("Larger text", "Увеличить текст")} onClick={() => updatePreferences({ textScale: readingValue("textScale", preferences.textScale + readingRanges.textScale.step) })}><Plus /></button>
      </span>
    </div>
    <div className="you-stepper">
      <strong>{t("Line spacing", "Интервал")}</strong>
      <span>
        <button type="button" disabled={preferences.lineHeight <= readingRanges.lineHeight.min} aria-label={spacingWords.tighter} onClick={() => updatePreferences({ lineHeight: readingValue("lineHeight", preferences.lineHeight - readingRanges.lineHeight.step) })}><Minus /></button>
        <output aria-live="polite">{percent(preferences.lineHeight)}</output>
        <button type="button" disabled={preferences.lineHeight >= readingRanges.lineHeight.max} aria-label={spacingWords.wider} onClick={() => updatePreferences({ lineHeight: readingValue("lineHeight", preferences.lineHeight + readingRanges.lineHeight.step) })}><Plus /></button>
      </span>
    </div>
    <p className="you-sheet__note">{t("Page movement follows your device setting.", "Движение страниц следует настройке устройства.")}</p>
    {changed && <button type="button" className="you-plain" onClick={(event) => {
      // The button goes once nothing is changed: focus stays in the dialog.
      event.currentTarget.closest('[role="dialog"]')?.querySelector<HTMLElement>("button")?.focus();
      updatePreferences({ textScale: readingRanges.textScale.initial, lineHeight: readingRanges.lineHeight.initial });
    }}>{t("Reset", "Сбросить настройки")}</button>}
  </>;
}
