"use client";

import { supabase } from "@/lib/boks/supabase-client";

/** Which letters an account gets (`20261203180000_boks_notifications.sql`). Everything is on until switched off. */
export type NotificationPreferences = {
  dailyAuthor: boolean;
  dailyReader: boolean;
  weekly: boolean;
  platformNews: boolean;
  /** Has boks of their own, so the author letter is worth offering. */
  isAuthor: boolean;
};

export async function loadNotificationPreferences(): Promise<NotificationPreferences | null> {
  if (!supabase) return null;
  const result = await supabase.rpc("get_my_notification_preferences");
  if (result.error) throw result.error;
  return (result.data as NotificationPreferences | null) ?? null;
}

export async function saveNotificationPreferences(next: NotificationPreferences): Promise<NotificationPreferences> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const result = await supabase.rpc("set_my_notification_preferences", {
    p_daily_author: next.dailyAuthor,
    p_daily_reader: next.dailyReader,
    p_weekly: next.weekly,
    p_platform_news: next.platformNews,
  });
  if (result.error) throw result.error;
  return result.data as NotificationPreferences;
}
