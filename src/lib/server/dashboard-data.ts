import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_PUBLIC_COLUMNS } from "@/lib/server/event-data";
import type { DjProfile, EventRecord } from "@/lib/types";

const EMPTY_PROFILE: DjProfile = { artistName: "", instagram: "", facebook: "" };

export async function loadUserEvents(userId: string): Promise<EventRecord[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("events")
    .select(EVENT_PUBLIC_COLUMNS)
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as EventRecord[];
}

export async function loadUserProfile(userId: string): Promise<DjProfile> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("dj_profiles")
    .select("artist_name, instagram, facebook")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return EMPTY_PROFILE;
  return {
    artistName: data.artist_name ?? "",
    instagram: data.instagram ?? "",
    facebook: data.facebook ?? "",
  };
}

export async function loadDashboardData(userId: string) {
  const [events, profile] = await Promise.all([loadUserEvents(userId), loadUserProfile(userId)]);
  return { events, profile };
}
