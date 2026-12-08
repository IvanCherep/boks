import type { UiLanguage } from "@/lib/i18n/ui-language";

/**
 * The `Intl` locale for dates and numbers in an interface language: «23 декабря»
 * and «30 000» in Russian, "December 23" and "30,000" in English.
 */
export function intlLocale(language: UiLanguage) {
  return language === "ru" ? "ru-RU" : "en-US";
}
