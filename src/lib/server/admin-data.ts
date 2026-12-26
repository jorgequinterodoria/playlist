import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildAdminOverview,
  type AdminActivityInput,
  type AdminAuthUserInput,
  type AdminEventInput,
  type AdminOverview,
  type AdminProfileInput,
} from "@/lib/admin";
import { REQUEST_PUBLIC_COLUMNS } from "@/lib/server/event-data";
import { logServerWarn } from "@/lib/server/logger";
import type { SongRequest } from "@/lib/types";

type PageResult<T> = {
  data: T[] | null;
  error: { message?: string; code?: string } | null;
  count?: number | null;
};

const PAGE_SIZE = 1000;
const MAX_ROWS = 50_000;

async function fetchAllPages<T>(run: (from: number, to: number) => PromiseLike<PageResult<T>>) {
  const rows: T[] = [];
  let offset = 0;
  while (offset < MAX_ROWS) {
    const { data, error, count } = await run(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    offset += page.length;
    if (page.length === 0) break;
    if (typeof count === "number") {
      if (offset >= count) break;
    } else if (page.length < PAGE_SIZE) {
      break;
    }
  }
  return rows;
}

async function loadAuthUsers(admin: ReturnType<typeof createAdminClient>) {
  const users: AdminAuthUserInput[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) throw error;
    const batch = data.users as AdminAuthUserInput[];
    users.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return users;
}

async function loadActivity(admin: ReturnType<typeof createAdminClient>) {
  const { data, error } = await admin
    .from("activity_log")
    .select("id, created_at, actor_user_id, actor_email, event_id, type, summary, metadata")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(300);
  if (error) {
    const missingTable =
      error.code === "42P01"
      || error.code === "PGRST205"
      || /activity_log|schema cache|does not exist/i.test(error.message ?? "");
    if (missingTable) {
      logServerWarn(
        "admin.activity",
        "activity_log table is not available; re-run schema.sql to enable activity logging.",
      );
      return { rows: [] as AdminActivityInput[], available: false };
    }
    throw error;
  }
  return { rows: (data ?? []) as AdminActivityInput[], available: true };
}

export async function loadAdminOverview(): Promise<AdminOverview> {
  const admin = createAdminClient();
  const [users, events, profiles, requests, activity] = await Promise.all([
    loadAuthUsers(admin),
    fetchAllPages<AdminEventInput>((from, to) =>
      admin
        .from("events")
        .select(
          "id, name, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at, owner_id",
          { count: "exact" },
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to) as unknown as PromiseLike<PageResult<AdminEventInput>>,
    ),
    fetchAllPages<AdminProfileInput>((from, to) =>
      admin
        .from("dj_profiles")
        .select("user_id, artist_name, instagram, facebook", { count: "exact" })
        .order("user_id")
        .range(from, to) as unknown as PromiseLike<PageResult<AdminProfileInput>>,
    ),
    fetchAllPages<SongRequest>((from, to) =>
      admin
        .from("song_requests")
        .select(REQUEST_PUBLIC_COLUMNS, { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to) as unknown as PromiseLike<PageResult<SongRequest>>,
    ),
    loadActivity(admin),
  ]);

  return buildAdminOverview({
    users,
    events,
    profiles,
    requests,
    activity: activity.rows,
    activityAvailable: activity.available,
  });
}
