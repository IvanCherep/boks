"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import {
  chooseTheme,
  readThemePreference,
  themeChangeEvent,
  themeStorageKey,
  type ThemePreference,
} from "@/components/boks/theme";

/**
 * The saved choice, kept truthful while it is on screen: another tab can
 * change it, and so can the theme button on the home page and in the side
 * column of this one (`chooseTheme` announces it).
 */
export function useThemePreference() {
  const [preference, setPreference] = useState<ThemePreference>(() => readThemePreference());
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === themeStorageKey) setPreference(readThemePreference());
    };
    const onChosen = () => setPreference(readThemePreference());
    window.addEventListener("storage", onStorage);
    window.addEventListener(themeChangeEvent, onChosen);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(themeChangeEvent, onChosen);
    };
  }, []);
  return preference;
}

/** "Системная", "Светлая", "Тёмная": the names the You page and this control share. */
export function useThemeLabel() {
  const { t } = useReaderPreferences();
  return (value: ThemePreference) => value === "system" ? t("System", "Системная") : value === "light" ? t("Light", "Светлая") : t("Dark", "Тёмная");
}

/**
 * Light, dark, or whatever the device uses: three small pictures of a page.
 * Native radio inputs, so arrow keys and screen readers work without anything
 * added. The choice is saved on this device the moment it is made.
 */
export function ThemeSetting() {
  const { t } = useReaderPreferences();
  const preference = useThemePreference();
  const label = useThemeLabel();
  return (
    <fieldset className="you-themes">
      <legend className="sr-only">{t("Appearance", "Оформление")}</legend>
      {(["system", "light", "dark"] as const).map((value) => (
        <label key={value} className="you-theme" data-choice={value}>
          <input type="radio" name="boks-theme" value={value} checked={preference === value} onChange={() => chooseTheme(value)} />
          <span className="you-theme__swatch" aria-hidden="true"><i /><b><Check /></b></span>
          <span>{label(value)}</span>
        </label>
      ))}
    </fieldset>
  );
}
