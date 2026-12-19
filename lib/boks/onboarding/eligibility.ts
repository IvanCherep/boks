/**
 * Who meets the introduction to boks (docs/onboarding.md). It never opens by
 * itself: a guest sees an invitation on the home page and on the feed's cover
 * until they finish it or close the invitation. `/start` (the link for social
 * networks) and `?welcome=1` open it on purpose, and Settings opens it again
 * for anyone.
 */

export const onboardingStorageKey = "boks-onboarding";

/** A guest's welcome is shown once per browser; whoever has seen the introduction has been welcomed. */
export const guestWelcomeKey = "boks-guest-welcome-seen";

/** The introduction of 2026-12-19 is the second one: finishing the first does not count for it. */
const currentTour = 2;

export type OnboardingRecord = {
  status: "completed" | "skipped";
  /** Which introduction `status` is about; absent: the first. */
  tour?: number;
  /** The cross on either invitation: both stay away in this browser. */
  inviteDismissed?: boolean;
  /** The first introduction's answers, not yet carried into an account the guest signs in to. */
  adoptPending?: boolean;
  answers?: unknown;
  at: number;
};

export function introductionStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

export function readOnboardingRecord(storage: Pick<Storage, "getItem"> | null): OnboardingRecord | null {
  try {
    const raw = storage?.getItem(onboardingStorageKey);
    if (!raw) return null;
    const value = JSON.parse(raw) as OnboardingRecord;
    return value && (value.status === "completed" || value.status === "skipped") ? value : null;
  } catch {
    return null;
  }
}

export function writeOnboardingRecord(storage: Pick<Storage, "setItem"> | null, record: OnboardingRecord) {
  try {
    storage?.setItem(onboardingStorageKey, JSON.stringify(record));
  } catch {
    // Private mode: the invitation may come back on the next visit.
  }
}

/** The answers have reached the account: the rest of the record stays. */
export function withoutPendingAnswers(record: OnboardingRecord): OnboardingRecord {
  const rest = { ...record };
  delete rest.adoptPending;
  delete rest.answers;
  return rest;
}

const finished = (record: OnboardingRecord | null) => record?.status === "completed" && (record.tour ?? 1) >= currentTour;

/**
 * A skip keeps the invitation, and a later skip never undoes a finish. Answers
 * still waiting for an account survive whatever happens here.
 */
export function updateIntroduction(existing: OnboardingRecord | null, choice: "completed" | "skipped" | "dismissed", now: number): OnboardingRecord {
  if (finished(existing)) return choice === "dismissed" ? { ...existing!, inviteDismissed: true } : existing!;
  return {
    ...existing,
    status: choice === "completed" ? "completed" : "skipped",
    tour: currentTour,
    ...(choice === "dismissed" ? { inviteDismissed: true } : {}),
    at: now,
  };
}

export function rememberIntroduction(choice: "completed" | "skipped" | "dismissed"): OnboardingRecord {
  const storage = introductionStorage();
  const record = updateIntroduction(readOnboardingRecord(storage), choice, Date.now());
  writeOnboardingRecord(storage, record);
  if (choice !== "dismissed") {
    try { storage?.setItem(guestWelcomeKey, "1"); } catch { /* The welcome may come once more. */ }
  }
  return record;
}

/** Opens by itself only when asked to in the address: `?welcome=1`. */
export function shouldOpenOnboarding(search: string) {
  return new URLSearchParams(search).get("welcome") === "1";
}

/** A guest who has neither finished this introduction nor closed its invitation in this browser. */
export function shouldInviteToOnboarding(input: { signedIn: boolean; record: OnboardingRecord | null }) {
  return !input.signedIn && !finished(input.record) && !input.record?.inviteDismissed;
}
