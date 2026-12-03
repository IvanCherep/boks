/** Where a letter's footer leads: settings (sign-in) and one-click unsubscribe (token). */
export type LetterPart = "author" | "reader" | "weekly" | "platform_news" | "all";

export const notificationSettingsPath = "/?settings=notifications";

export function unsubscribePath(token: string, part: LetterPart) {
  return `/api/notifications/unsubscribe?t=${encodeURIComponent(token)}&k=${part}`;
}

export function notificationLinks(siteUrl: string, token: string) {
  return {
    siteUrl,
    settingsUrl: `${siteUrl}${notificationSettingsPath}`,
    unsubscribeUrl: (part: LetterPart) => `${siteUrl}${unsubscribePath(token, part)}`,
  };
}
