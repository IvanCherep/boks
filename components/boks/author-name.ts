import { useCallback } from "react";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { seriesRegistry, useLiveSeries } from "@/components/boks/series/live-series";
import { currentUiLanguage, useUiLanguage } from "@/components/boks/ui-language";

/**
 * An author's name as this reader's interface shows it: as written in Russian,
 * in Latin letters in English (`lib/i18n/latin-name.ts`). Use it wherever a
 * name of a person is drawn as interface (shelf, author page, search), never
 * inside a text or a story card, which keep the work's own language.
 */
export function useAuthorName() {
  const language = useUiLanguage();
  const { registry } = useLiveSeries();
  return useCallback((name: string) => authorNameIn(language, name, registry.latin), [language, registry]);
}

/** The same outside React (aria labels built in handlers, share texts). */
export function authorNameNow(name: string) {
  return authorNameIn(currentUiLanguage(), name, seriesRegistry().latin);
}
