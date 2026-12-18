import { withUnreachableTimeout } from "@/lib/boks/network-errors";
import { createClient } from "@supabase/supabase-js";
import type { BoksUserContext } from "@/components/boks/client-types";
import { describeMagicLinkRedirectError } from "@/lib/boks/magic-link-errors";
import { readableBoksError } from "@/lib/boks/errors";
import { deviceLanguages, readUiLanguagePreference, resolveUiLanguage, type UiLanguage } from "@/lib/i18n/ui-language";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabaseRestUrl = supabaseUrl ? `${supabaseUrl as string}/rest/v1` : null;
export const supabasePublishableApiKey = (supabasePublishableKey as string | undefined) ?? null;

/**
 * Session storage that cannot throw.
 *
 * `localStorage` is not always available even when it exists: a browser with
 * site data blocked, a privacy mode, an in-app browser, and an iOS private
 * window all raise on access rather than returning null. The default storage
 * adapter does not catch that, so the throw surfaces from `getSession()` while
 * the reader is booting - which is one of the ways this app reached a blank
 * screen. Falling back to memory costs the reader their session when they close
 * the tab, and keeps them reading now.
 */
const sessionMemory = new Map<string, string>();

/**
 * Until 2026-11-07 the API lived on vcmrvnihbptostnzaean.supabase.co, and
 * supabase-js names the stored session after the API host. The accounts and
 * their sessions moved to our own server with everything else, so a reader
 * who last read on tryboks.com before the move still has a valid session under
 * the old name. Pick it up once, under the new name, instead of making them a
 * fresh guest with no history.
 */
export const legacyAuthStorageKey = "sb-vcmrvnihbptostnzaean-auth-token";

export function readAuthItem(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, key: string) {
  const value = storage.getItem(key);
  if (value !== null || !key.endsWith("-auth-token") || key === legacyAuthStorageKey) return value;
  const legacy = storage.getItem(legacyAuthStorageKey);
  if (legacy === null) return null;
  storage.setItem(key, legacy);
  storage.removeItem(legacyAuthStorageKey);
  return legacy;
}

const resilientAuthStorage = {
  getItem(key: string) {
    try {
      return typeof window === "undefined" ? null : readAuthItem(window.localStorage, key);
    } catch {
      return sessionMemory.get(key) ?? null;
    }
  },
  setItem(key: string, value: string) {
    sessionMemory.set(key, value);
    try {
      if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    } catch {
      // Memory already has it.
    }
  },
  removeItem(key: string) {
    sessionMemory.delete(key);
    try {
      if (typeof window !== "undefined") window.localStorage.removeItem(key);
    } catch {
      // Nothing else to do.
    }
  },
};

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabasePublishableKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: "pkce",
        storage: resilientAuthStorage,
      },
    })
  : null;

/**
 * The access token, kept where a `pagehide` handler can reach it without
 * awaiting anything. Reading the session is asynchronous, and a page that is
 * being torn down does not reliably get another microtask.
 */
let cachedAccessToken: string | null = null;
let magicLinkRedirectPromise: Promise<void> | null = null;

if (supabase) {
  void settleBoksMagicLinkRedirect()
    .catch(() => undefined)
    .then(() => supabase.auth.getSession())
    .then((result) => {
      cachedAccessToken = result.data.session?.access_token ?? null;
    });
  supabase.auth.onAuthStateChange((event, session) => {
    cachedAccessToken = session?.access_token ?? null;
    // INITIAL_SESSION too: a reader signed in before this was added gets kept on their next visit.
    if ((event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session && !session.user.is_anonymous) {
      keepSession(session.refresh_token);
    }
    if ((event === "INITIAL_SESSION" || event === "SIGNED_IN") && session && !session.user.is_anonymous) {
      // Outside the callback: supabase-js must not be awaited inside its own auth event.
      const userId = session.user.id;
      setTimeout(() => void saveUiLanguageToProfile(userId), 0);
    }
  });
}

/**
 * The interface language on the person's profile (`user_profiles.ui_language`),
 * so their letters are written in it. Saved when a signed-in page opens and
 * when they change it; at most once per page for the same language.
 */
let savedUiLanguage: string | null = null;
export async function saveUiLanguageToProfile(userId?: string) {
  if (!supabase || typeof window === "undefined") return;
  const language = resolveUiLanguage(readUiLanguagePreference(), deviceLanguages());
  const id = userId ?? (await supabase.auth.getSession()).data.session?.user.id;
  if (!id) return;
  const key = `${id}:${language}`;
  if (savedUiLanguage === key) return;
  savedUiLanguage = key;
  const { error } = await supabase.rpc("set_my_ui_language", { p_language: language });
  if (error) savedUiLanguage = null;
}

/**
 * Keeping a reader signed in when the browser forgets them
 * (`lib/boks/session-keeper.ts`): every new refresh token of a signed-in
 * account is also kept in an HttpOnly cookie by our server, and a page that
 * finds no session in storage asks for it back before anything else.
 */
let keptToken: string | null = null;
function keepSession(refreshToken: string) {
  if (typeof window === "undefined" || !refreshToken || refreshToken === keptToken) return;
  keptToken = refreshToken;
  void fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    keepalive: true,
  }).catch(() => {
    keptToken = null;
  });
}

let restorePromise: Promise<void> | null = null;
/** Once per page: a session the browser lost, back from the kept cookie. Bounded. */
export function restoreKeptSession() {
  if (!supabase || typeof window === "undefined") return Promise.resolve();
  restorePromise ??= (async () => {
    try {
      const current = await supabase.auth.getSession();
      if (current.data.session) return;
      const answer = await fetch("/api/session/restore", { method: "POST", signal: AbortSignal.timeout(4000) });
      if (!answer.ok) return;
      const { session } = (await answer.json()) as { session: { access_token: string; refresh_token: string } | null };
      if (!session) return;
      keptToken = session.refresh_token;
      await supabase.auth.setSession(session);
    } catch {
      // Unreachable or refused: the reader carries on as they would have.
    }
  })();
  return restorePromise;
}

export function getCachedAccessToken() {
  return cachedAccessToken;
}

function readHashParams() {
  if (typeof window === "undefined" || !window.location.hash.startsWith("#")) return null;
  return new URLSearchParams(window.location.hash.slice(1));
}

function readSearchParams() {
  if (typeof window === "undefined" || !window.location.search) return null;
  return new URLSearchParams(window.location.search);
}

function clearAuthRedirectFromUrl() {
  if (typeof window === "undefined") return;

  const searchParams = new URLSearchParams(window.location.search);
  const authSearchKeys = ["code", "error", "error_code", "error_description", "ui"];
  authSearchKeys.forEach((key) => searchParams.delete(key));

  const search = searchParams.toString();
  const nextUrl = `${window.location.pathname}${search ? `?${search}` : ""}`;
  window.history.replaceState(window.history.state, document.title, nextUrl);
}

function clearStoredSupabaseSession() {
  if (typeof window === "undefined" || !supabaseUrl) return;

  try {
    const projectRef = new URL(supabaseUrl as string).hostname.split(".")[0];
    window.localStorage.removeItem(`sb-${projectRef}-auth-token`);
  } catch {
    // The URL is validated by createClient; this guard only keeps cleanup best-effort.
  }
}

/**
 * A sign-in link that did not work: clean the URL and leave a plain-language
 * notice for the page. The session already on this device is left alone. It
 * used to be deleted here, so tapping an old link - a second tap, an email
 * scanner that opened it first, the earlier of two emails - signed out a
 * reader who was signed in.
 */
function rememberUnusableMagicLink(message?: string | null) {
  clearAuthRedirectFromUrl();
  saveMagicLinkRedirectNotice(describeMagicLinkRedirectError(message));
}

/** The session stored on this device is itself broken: drop it as well. */
function forgetBrokenSession(message?: string | null) {
  clearStoredSupabaseSession();
  rememberUnusableMagicLink(message);
}

function isUnusableMagicLinkError(message?: string | null) {
  const normalized = (message ?? "").toLowerCase();
  return (
    normalized.includes("email link is invalid") ||
    normalized.includes("invalid refresh token") ||
    normalized.includes("refresh token not found") ||
    normalized.includes("expired") ||
    normalized.includes("invalid jwt") ||
    normalized.includes("unrecognized jwt kid")
  );
}

/**
 * Supabase magic links now use PKCE and return `?code=...`. Older emails may
 * still contain implicit-flow tokens in the hash, so keep a fallback that can
 * explain expired or already-used links without leaving broken tokens in the URL.
 */
export async function settleBoksMagicLinkRedirect() {
  if (!supabase) return;
  if (magicLinkRedirectPromise) return magicLinkRedirectPromise;

  magicLinkRedirectPromise = (async () => {
    const searchParams = readSearchParams();
    const searchError = searchParams?.get("error_description") || searchParams?.get("error");
    if (searchError) {
      rememberUnusableMagicLink(searchError);
      return;
    }

    const code = searchParams?.get("code");
    if (code) {
      try {
        const exchanged = await supabase.auth.exchangeCodeForSession(code);
        if (exchanged.error) throw exchanged.error;
        cachedAccessToken = exchanged.data.session?.access_token ?? null;
      } catch (error) {
        rememberUnusableMagicLink(error instanceof Error ? error.message : null);
      } finally {
        clearAuthRedirectFromUrl();
      }
      return;
    }

    const hashParams = readHashParams();
    if (!hashParams) return;

    const error = hashParams.get("error_description") || hashParams.get("error");
    if (error) {
      rememberUnusableMagicLink(error);
      return;
    }

    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    if (!refreshToken) return;

    try {
      if (accessToken) {
        const session = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (!session.error) {
          cachedAccessToken = session.data.session?.access_token ?? null;
          return;
        }
      }

      const refreshed = await supabase.auth.refreshSession({
        refresh_token: refreshToken,
      });
      if (refreshed.error) throw refreshed.error;
      cachedAccessToken = refreshed.data.session?.access_token ?? null;
    } catch (error) {
      rememberUnusableMagicLink(error instanceof Error ? error.message : null);
    } finally {
      clearAuthRedirectFromUrl();
    }
  })();

  return magicLinkRedirectPromise;
}

/**
 * A new account's first page load asks for its profile from two places at
 * once (the sign-in and the account panel). Both derive the same nickname, so
 * the slower insert trips the nickname's unique index (23505, a 409) although
 * the row now exists. Asked again, the database finds the row and answers it.
 */
async function ensureProfile(displayName: string) {
  const first = await supabase!.rpc("ensure_boks_user_profile", { p_display_name: displayName });
  if (first.error?.code !== "23505") return first;
  return supabase!.rpc("ensure_boks_user_profile", { p_display_name: displayName });
}

export async function getAnonymousSupabaseUserId() {
  if (!supabase) return null;

  await settleBoksMagicLinkRedirect();
  // Before a guest session is made: the reader may only have been forgotten.
  await restoreKeptSession();

  // Bounded, because this is the first thing the app does and a hanging call
  // here is a blank screen for as long as the reader will tolerate one. On a
  // network that blocks the API host it fails in eight seconds with a reason
  // the reader screen can explain.
  const sessionResult = await withUnreachableTimeout(supabase.auth.getSession(), "the boks session");
  if (sessionResult.error) {
    if (!isUnusableMagicLinkError(sessionResult.error.message)) throw sessionResult.error;
    forgetBrokenSession(sessionResult.error.message);
  }
  if (sessionResult.data.session?.user.id) return sessionResult.data.session.user.id;

  const signInResult = await withUnreachableTimeout(
    supabase.auth.signInAnonymously(),
    "signing in as a guest"
  );
  if (signInResult.error) throw signInResult.error;

  return signInResult.data.user?.id ?? null;
}

export async function getCurrentSupabaseUser() {
  if (!supabase) return null;

  await settleBoksMagicLinkRedirect();
  await restoreKeptSession();

  const sessionResult = await withUnreachableTimeout(supabase.auth.getSession(), "the boks session");
  if (sessionResult.error) {
    if (!isUnusableMagicLinkError(sessionResult.error.message)) throw sessionResult.error;
    forgetBrokenSession(sessionResult.error.message);
    return null;
  }

  return sessionResult.data.session?.user ?? null;
}

export async function getCurrentBoksUserContext(): Promise<BoksUserContext | null> {
  if (!supabase) return null;

  const user = await getCurrentSupabaseUser();
  if (!user) return null;

  const result = await supabase.rpc("get_boks_user_context");
  if (result.error) throw result.error;

  const context = result.data as BoksUserContext;
  if (context.isAnonymous || context.handle) return context;

  // A signed-in reader with no @nickname has no profile row, which happens
  // whenever the email link is opened on a device that did not ask for it -
  // asked for on a phone, opened on a laptop - or after the browser cleared
  // its storage. The handle is the only public identity boks has: without a
  // row their comments and any boks they published would have nothing to
  // attribute them to, and every surface would call them "@reader". This is
  // the one seam every surface reads identity through, so the row is created
  // here. The RPC derives the nickname from the email and is idempotent.
  const ensured = await ensureProfile("");
  if (ensured.error) throw ensured.error;

  return ensured.data as BoksUserContext;
}

type PendingMagicLinkProfile = {
  email: string;
  displayName: string;
  handle: string;
  acceptedTermsVersion: string | null;
  createdAt: string;
};

const pendingMagicLinkProfileKey = "boks-pending-magic-link-profile";
const magicLinkRedirectNoticeKey = "boks-magic-link-redirect-notice";

type MagicLinkErrorContext = {
  flow: "signin" | "signup" | "admin";
};

function normalizedEmail(email: string) {
  return email.trim().toLowerCase();
}

function redirectUrl(path = "/", language?: UiLanguage) {
  if (typeof window === "undefined") return undefined;
  const url = new URL(path, window.location.origin);
  if (language) url.searchParams.set("ui", language);
  return url.toString();
}

function savePendingMagicLinkProfile(profile: PendingMagicLinkProfile | null) {
  if (typeof window === "undefined") return;
  if (!profile) {
    window.localStorage.removeItem(pendingMagicLinkProfileKey);
    return;
  }
  window.localStorage.setItem(pendingMagicLinkProfileKey, JSON.stringify(profile));
}

function saveMagicLinkRedirectNotice(message: string) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(magicLinkRedirectNoticeKey, message);
}

export function consumeBoksMagicLinkRedirectNotice() {
  if (typeof window === "undefined") return "";
  const message = window.sessionStorage.getItem(magicLinkRedirectNoticeKey) ?? "";
  window.sessionStorage.removeItem(magicLinkRedirectNoticeKey);
  return message;
}

function readPendingMagicLinkProfile() {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem(pendingMagicLinkProfileKey) ?? "null") as PendingMagicLinkProfile | null;
  } catch {
    return null;
  }
}

export async function requestBoksMagicLink(input: {
  email: string;
  displayName?: string;
  handle?: string;
  acceptedTermsVersion?: string | null;
  redirectPath?: string;
  shouldCreateUser?: boolean;
  /** The interface language: the sign-in letter is written in it (deploy/mailer reads `ui` from the redirect). */
  language?: UiLanguage;
}) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const email = normalizedEmail(input.email);
  if (!email) throw new Error("Enter your email.");

  const result = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: redirectUrl(input.redirectPath ?? "/", input.language),
      shouldCreateUser: input.shouldCreateUser ?? true,
    },
  });
  if (result.error) throw result.error;

  if (input.acceptedTermsVersion) {
    savePendingMagicLinkProfile({
      email,
      displayName: input.displayName?.trim() || "Reader",
      handle: input.handle?.trim() || "",
      acceptedTermsVersion: input.acceptedTermsVersion,
      createdAt: new Date().toISOString(),
    });
  }
}

/**
 * The code from the email, as a reader hands it over.
 *
 * They paste it with a space in the middle, or with the full stop that ended
 * the sentence around it, or they read it aloud to themselves and type it with
 * a dash. Keeping only the digits costs nothing and removes every one of those
 * as a reason to be refused.
 */
export function normalizeBoksEmailCode(value: string) {
  return (value ?? "").replace(/\D+/g, "").slice(0, boksEmailCodeLength);
}

/** Supabase's email OTP. Six digits is its default and what we ask it for. */
export const boksEmailCodeLength = 6;

/**
 * Sign in with the code instead of the link.
 *
 * The link cannot work everywhere. Opened from a mail app, or from an app
 * installed to the home screen, it lands in a different browser context from
 * the one that asked for it - and the PKCE verifier that proves the request
 * was ours stays behind in the context that is now not being used. That is
 * https://github.com/IvanCherep/boks/issues/6: in the web app there was no way
 * in at all. A code is typed where the sign-in started, so there is nothing to
 * carry between contexts.
 *
 * Both arrive in the same email from the same `signInWithOtp` call; nothing
 * extra is sent. The code only appears in the email if the Magic Link template
 * asks for `{{ .Token }}` - see docs/hosting.md.
 */
export async function verifyBoksEmailCode(input: { email: string; code: string }) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const email = normalizedEmail(input.email);
  const token = normalizeBoksEmailCode(input.code);
  if (!email) throw new Error("Enter your email.");
  if (token.length < boksEmailCodeLength) {
    throw new Error(`Enter the ${boksEmailCodeLength} digits from the email.`);
  }

  const result = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (result.error) throw result.error;
}

/** What a refused code means, in words a reader can act on. */
export function explainBoksEmailCodeError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();

  if (normalized.includes("expired") || normalized.includes("invalid")) {
    // Supabase answers the same way for a wrong code and a code that has run
    // out, and it is right to: saying which would tell someone guessing that
    // they had the right address and the wrong digits.
    return "That code did not work. Check the newest email, or send a new one - asking for a new code stops the old one working.";
  }

  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Too many tries just now. Wait a minute and use the code from the newest email.";
  }

  return readableBoksError(error, "Could not sign you in with that code.");
}

export function explainBoksMagicLinkError(error: unknown, context: MagicLinkErrorContext) {
  const message = error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();

  if (normalized.includes("signups not allowed for otp")) {
    if (context.flow === "admin") {
      return "This email is not connected to an admin account yet. Sign in with an existing admin email, or grant admin access from the admin panel.";
    }
    return context.flow === "signin"
      ? "No boks account exists for this email yet. Use Sign up - it is free and keeps your reading history connected."
      : "Could not create this account by email link. Try again in a minute.";
  }

  if (
    // GoTrue says "Error sending confirmation email" for a new address, "… magic link email" for a known one.
    normalized.includes("error sending") ||
    normalized.includes("email address not authorized") ||
    normalized.includes("smtp")
  ) {
    return "boks could not send the email right now. Try again in a few minutes.";
  }

  if (
    normalized.includes("rate limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("email rate limit") ||
    normalized.includes("over email send rate limit")
  ) {
    return "Too many sign-in emails were requested just now. Try again in a few minutes.";
  }

  if (normalized.includes("invalid login")) return "This email could not be signed in.";
  if (normalized.includes("already registered")) return "This email already has an account. Sign in instead.";
  if (
    normalized.includes("invalid refresh token") ||
    normalized.includes("refresh token not found") ||
    normalized.includes("expired") ||
    normalized.includes("invalid jwt") ||
    normalized.includes("unrecognized jwt kid")
  ) {
    return "This sign-in link has expired or was already used. Request a new one - only the newest link works.";
  }

  // Never the server's own words: they are English and technical («Error …», a status code).
  return "Could not send the boks email link.";
}

export async function completePendingBoksMagicLinkProfile(termsVersion: string): Promise<BoksUserContext | null> {
  if (!supabase) return null;

  const user = await getCurrentSupabaseUser();
  if (!user || user.is_anonymous) return null;

  const pending = readPendingMagicLinkProfile();
  if (!pending || normalizedEmail(user.email ?? "") !== normalizedEmail(pending.email)) {
    // No pending record: the link was opened on another device, or storage was
    // cleared. `getCurrentBoksUserContext` provisions the profile in that case.
    return getCurrentBoksUserContext();
  }

  const ensure = await ensureProfile(pending.displayName || "Reader");
  if (ensure.error) throw ensure.error;

  const ensuredContext = ensure.data as BoksUserContext;
  if (ensuredContext.termsAcceptedAt) {
    // A sign-up draft can outlive the link that created it (for example after
    // signing an existing account in on the same browser). Replaying that
    // draft used to try to rename the real account on every settings open;
    // one taken nickname then prevented history, follows and settings from
    // loading at all. An account that already accepted terms is complete, so
    // the draft has no remaining work and must not mutate it.
    savePendingMagicLinkProfile(null);
    return ensuredContext;
  }

  // The current sign-up form asks only for email and derives a unique handle
  // in `ensure_boks_user_profile`. Older drafts may still carry a requested
  // handle from the retired form; replaying it here can rename an existing
  // account or fail on a name somebody else took. Nickname changes belong to
  // the explicit Settings action, never to opening an email link.
  const accept = await supabase.rpc("accept_boks_terms", {
    p_terms_version: pending.acceptedTermsVersion || termsVersion,
  });
  if (accept.error) throw accept.error;

  savePendingMagicLinkProfile(null);
  return accept.data as BoksUserContext;
}

export async function signOutBoksUser() {
  if (!supabase) return;

  // "Sign out of this device" means this device. The default scope is
  // global, which also ended the reader's sessions on every other device.
  const result = await supabase.auth.signOut({ scope: "local" });
  if (result.error) throw result.error;
  // Signing out forgets the kept session too, or the next visit would bring it back.
  keptToken = null;
  await fetch("/api/session", { method: "DELETE" }).catch(() => undefined);
}
