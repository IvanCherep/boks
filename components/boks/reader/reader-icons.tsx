import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };
function glyph(body: ReactNode) {
  return function ReaderGlyph({ size = 24, ...props }: IconProps) {
    return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{body}</svg>;
  };
}
// Accepted v44 glyphs, independent of the prototype's screen router.
export const ReaderBookIcon = glyph(<path d="M3.5 4.5h6L12 7l2.5-2.5h6v15h-6L12 21l-2.5-1.5h-6zM12 7v14M6 8h3M15 8h3" />);
export const ReaderFilmIcon = glyph(<><path d="M4 3.5h16v17H4zM4 7h16M4 17h16M8 3.5V7M16 3.5V7M8 17v3.5M16 17v3.5" /><path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor" stroke="none" /></>);
export const ReaderUserIcon = glyph(<><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>);
export const ReaderHeartIcon = glyph(<path d="M12 20.5 3.8 12a5.1 5.1 0 0 1 7.4-7l.8.9.8-.9a5.1 5.1 0 0 1 7.4 7z" />);
export const ReaderCommentsIcon = glyph(<path d="M20.5 11.5a8.5 8.5 0 1 0-15.4 5l-1.2 4.6 4.7-1.5a8.5 8.5 0 0 0 11.9-8.1Z" />);
export const ReaderShareIcon = glyph(<path d="m3 4 19 8-19 8 4-8zm4 8h15" />);
/** Send what was written: the share plane, solid. */
export const ReaderSendIcon = glyph(<path d="M20.5 2.3C21.8 1.77 22.87 2.6 22.51 4L18.4 20.1C18.1 21.28 17.06 21.59 16.1 20.85L9.4 15.64 17.58 7.31C17.95 6.92 17.53 6.48 17.1 6.78L7.04 13.82 2.25 12.1C.93 11.63.89 10.34 2.22 9.8ZM8.12 16.44 11.46 19.04 9.2 21.04Q8.12 21.97 8.12 20.52Z" fill="currentColor" stroke="none" />);
/** The outlined plane: send a link to someone (the kit's share). */
export const ReaderPlaneIcon = glyph(<path d="M21 3 3 10l7 4 4 7zM10 14 21 3" />);
export const ReaderLinkIcon = glyph(<path d="M10 13.5a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 10.5a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />);
export const ReaderArrowOutIcon = glyph(<path d="M6.5 17.5l11-11M8.5 6.5h9v9" />);
export const ReaderNextIcon = glyph(<path d="M3 12h17m-6-6 6 6-6 6" />);
export const ReaderBackIcon = glyph(<path d="M21 12H4m6-6-6 6 6 6" />);
export const ReaderDownIcon = glyph(<path d="M12 3v17m-6-6 6 6 6-6" />);
export const ReaderPlayIcon = glyph(<path d="m8 4 12 8-12 8z" fill="currentColor" stroke="none" />);
export const ReaderTypeIcon = glyph(<path d="M3 7V4h16v3M11 4v16M7 20h8M17 12h6m-3 0v8" />);
export const ReaderSettingsIcon = glyph(<path d="M3 7h8m4 0h6M3 17h3m4 0h11M11 4v6M6 14v6" />);
export const ReaderMoreIcon = glyph(<><circle cx="5" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="19" cy="12" r="1" fill="currentColor" /></>);
export const ReaderSearchIcon = glyph(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>);
export const ReaderHomeIcon = glyph(<path d="M3 10a2 2 0 0 1 .7-1.5l7-5.6a2 2 0 0 1 2.6 0l7 5.6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2z" />);
export const ReaderSidebarIcon = glyph(<><rect x="2.5" y="3.5" width="19" height="17" rx="3" /><path d="M9 4v16" /><path d="m14 9 3 3-3 3" /></>);
export const ReaderSunIcon = glyph(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>);
export const ReaderMoonIcon = glyph(<path d="M12 3a6.5 6.5 0 0 0 9 9 9 9 0 1 1-9-9z" />);
export const ReaderCloseIcon = glyph(<path d="m6 6 12 12M18 6 6 18" />);
export const ReaderChevronIcon = glyph(<path d="m10 6 6 6-6 6" />);
export const ReaderChevronLeftIcon = glyph(<path d="m14 6-6 6 6 6" />);
export const ReaderCopyIcon = glyph(<><rect x="8" y="8" width="13" height="13" rx="3" /><path d="M4 16a2 2 0 0 1-2-2V5a3 3 0 0 1 3-3h9a2 2 0 0 1 2 2" /></>);

// The reader's sections, drawn as in the design kit's own icons.js (Лента, Поиск, Главная, Вы).
export const NavFeedIcon = glyph(<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14" />);
export const NavSearchIcon = glyph(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>);
export const NavHomeIcon = ReaderHomeIcon;
export const NavYouIcon = glyph(<><circle cx="12" cy="7" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>);
