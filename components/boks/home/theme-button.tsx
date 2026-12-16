"use client";

import { defineMessages } from "@/lib/i18n/messages";
import { useMessages } from "@/components/boks/ui-language";
import { chooseTheme } from "@/components/boks/theme";
import { ReaderMoonIcon, ReaderSunIcon } from "@/components/boks/reader/reader-icons";

/**
 * Dark and back in one tap (the owner's ask, 2026-12-16): at the top of the
 * home page on a phone, in the side column from 1024 px. It sets the same
 * per-device choice as «Оформление» in You (light or dark, no longer the
 * system's), which follows it.
 *
 * What it shows comes from `data-theme` on <html> in CSS, both versions
 * drawn and one hidden: the boot script sets the theme before the first
 * paint, so the button is right from the first frame, before React runs.
 */
const themeMessages = defineMessages(
  { dark: "Dark mode", light: "Light mode" },
  { ru: { dark: "Тёмная тема", light: "Светлая тема" } },
);

function toggleTheme() {
  chooseTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
}

export function ThemeButton({ variant }: { variant: "nav" | "icon" }) {
  const words = useMessages(themeMessages);
  // `bx-theme--to-dark` is seen while the page is light, `--to-light` while it is dark.
  const icons = <>
    <ReaderMoonIcon className="bx-theme--to-dark" size={22} />
    <ReaderSunIcon className="bx-theme--to-light" size={22} />
  </>;
  const names = <>
    <span className="bx-theme--to-dark">{words.dark}</span>
    <span className="bx-theme--to-light">{words.light}</span>
  </>;
  if (variant === "nav") {
    return (
      <button type="button" className="bx-nav__theme" onClick={toggleTheme}>
        <span className="bx-nav__icon">{icons}</span>
        <span className="bx-nav__label">{names}</span>
      </button>
    );
  }
  return (
    <button type="button" className="bx-icon-button bx-home__theme" onClick={toggleTheme}>
      {icons}
      <span className="sr-only">{names}</span>
    </button>
  );
}
