"use client";

import { supabase } from "@/lib/boks/supabase-client";

/** What the first introduction (until 2026-12-19) asked; a guest of it may still be about to sign in. */
export type OnboardingAnswers = {
  version: number;
  status: "completed" | "skipped";
  readingLanguages: string[];
  form: "any" | "prose" | "poetry";
  classics: { id: string; name: unknown }[];
};

/**
 * The first introduction's answers into the reader's account:
 * `save_my_starting_preferences`, read back by the feed. `adopt`: a guest's
 * answers carried into the account they signed in to, which keeps its own if
 * it already has some.
 */
export async function saveStartingPreferences(answers: OnboardingAnswers, options: { adopt?: boolean; visitorId?: string | null } = {}) {
  if (!supabase) return null;
  const result = await supabase.rpc("save_my_starting_preferences", {
    p_answers: answers,
    p_adopt: Boolean(options.adopt),
    p_visitor_id: options.visitorId ?? null,
  });
  if (result.error) throw result.error;
  return result.data;
}
