/** The clipboard, else the old copy command (an http page, an older Safari). False when neither worked. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const focused = document.activeElement as HTMLElement | null;
    const field = document.createElement("textarea");
    field.readOnly = true;
    // 16px: iOS zooms into a smaller field.
    field.style.cssText = "font-size:16px;position:fixed;left:0;top:0;opacity:0";
    field.value = text;
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      focused?.focus({ preventScroll: true });
    }
  }
}
