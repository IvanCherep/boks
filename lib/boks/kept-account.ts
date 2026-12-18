/**
 * Whether this browser keeps a signed-in session, read at once, without asking
 * the server: `sb-*-auth-token` of a user who is not anonymous (every guest has
 * an anonymous one). False means a guest for certain, so a page need not wait
 * for the account lookup to draw the guest's version; true is a "maybe" the
 * lookup settles. The same rule as `earlyLandingFrameScript`, which runs before
 * any module does.
 */
export function browserKeepsAccount(storage?: Pick<Storage, "length" | "key" | "getItem">): boolean {
  try {
    const kept = storage ?? window.localStorage;
    for (let index = 0; index < kept.length; index += 1) {
      const key = kept.key(index) ?? "";
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      const value = kept.getItem(key);
      if (!value) continue;
      try {
        const session = JSON.parse(value) as { user?: { is_anonymous?: boolean }; currentSession?: { user?: { is_anonymous?: boolean } } } | null;
        const user = session?.user ?? session?.currentSession?.user;
        if (user && !user.is_anonymous) return true;
      } catch {
        // Something is kept that cannot be read here: let the lookup say.
        return true;
      }
    }
    return false;
  } catch {
    // Storage is closed to us: not known.
    return true;
  }
}
