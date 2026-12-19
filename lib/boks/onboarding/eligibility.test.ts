import { describe, expect, it } from "vitest";
import { readOnboardingRecord, shouldInviteToOnboarding, shouldOpenOnboarding, updateIntroduction, withoutPendingAnswers, type OnboardingRecord } from "./eligibility";

const invited = (record: OnboardingRecord | null, signedIn = false) => shouldInviteToOnboarding({ signedIn, record });

describe("shouldOpenOnboarding", () => {
  it("never opens by itself", () => {
    expect(shouldOpenOnboarding("")).toBe(false);
    expect(shouldOpenOnboarding("?from=telegram")).toBe(false);
  });
  it("opens when asked to in the address", () => {
    expect(shouldOpenOnboarding("?welcome=1")).toBe(true);
    expect(shouldOpenOnboarding("?welcome=0")).toBe(false);
  });
});

describe("the invitation", () => {
  it("meets every guest, and no account", () => {
    expect(invited(null)).toBe(true);
    expect(invited(null, true)).toBe(false);
  });
  it("comes back to guests who finished or skipped the first introduction", () => {
    expect(invited({ status: "completed", at: 1 })).toBe(true);
    expect(invited({ status: "skipped", at: 1 })).toBe(true);
  });
  it("stays after a skip, goes after a finish or the cross", () => {
    expect(invited(updateIntroduction(null, "skipped", 1))).toBe(true);
    expect(invited(updateIntroduction(null, "completed", 1))).toBe(false);
    expect(invited(updateIntroduction(null, "dismissed", 1))).toBe(false);
  });
  it("does not return when the introduction is replayed and skipped", () => {
    const done = updateIntroduction(null, "completed", 1);
    expect(updateIntroduction(done, "skipped", 2)).toEqual(done);
    const closed = updateIntroduction(null, "dismissed", 1);
    expect(invited(updateIntroduction(closed, "skipped", 2))).toBe(false);
  });
});

describe("answers of the first introduction", () => {
  const waiting: OnboardingRecord = { status: "completed", adoptPending: true, answers: { version: 1 }, at: 1 };
  it("wait for the account through the new one", () => {
    for (const choice of ["completed", "skipped", "dismissed"] as const) {
      expect(updateIntroduction(waiting, choice, 2)).toMatchObject({ adoptPending: true, answers: { version: 1 }, tour: 2 });
    }
  });
  it("leave the record once they arrived", () => {
    expect(withoutPendingAnswers({ ...waiting, tour: 2, inviteDismissed: true })).toEqual({ status: "completed", tour: 2, inviteDismissed: true, at: 1 });
  });
});

describe("readOnboardingRecord", () => {
  it("ignores missing or malformed records", () => {
    expect(readOnboardingRecord(null)).toBeNull();
    expect(readOnboardingRecord({ getItem: () => "{broken" })).toBeNull();
    expect(readOnboardingRecord({ getItem: () => JSON.stringify({ status: "?" }) })).toBeNull();
    expect(readOnboardingRecord({ getItem: () => JSON.stringify({ status: "skipped", at: 5 }) })?.status).toBe("skipped");
  });
});
