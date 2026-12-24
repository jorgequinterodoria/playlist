import { createAdminClient } from "@/lib/supabase/admin";
import type { EventRecord, SongRequest } from "@/lib/types";

export const EVENT_PUBLIC_COLUMNS =
  "id, name, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at";
export const REQUEST_PUBLIC_COLUMNS =
  "id, event_id, title, artist, note, requester, status, vote_count, is_explicit, created_at, updated_at";

const ACTIVE_GUEST_STATUSES = ["approved", "playing"];
const ACTIVE_HOST_STATUSES = ["pending", "approved", "playing"];
const HISTORY_GUEST_STATUSES = ["played"];
const HISTORY_HOST_STATUSES = ["played", "rejected"];

// Active requests are never hidden behind the history page limit.
const ACTIVE_REQUEST_LIMIT = 500;
export const HISTORY_PAGE_SIZE = 60;

const HISTORY_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

export function isValidHistoryTimestamp(value: string) {
  return HISTORY_TIMESTAMP_PATTERN.test(value) && !Number.isNaN(Date.parse(value));
}

export function historyKeysetFilter(historyBefore: string, historyBeforeId: string) {
  return `created_at.lt.${historyBefore},and(created_at.eq.${historyBefore},id.lt.${historyBeforeId})`;
}

export type EventWithOwner = EventRecord & { owner_id: string | null };

export type LoadedRequests = {
  requests: SongRequest[];
  historyHasMore: boolean;
  historyNextBefore: string | null;
  historyNextBeforeId: string | null;
};

export async function loadEventBySlug(
  slug: string,
  options: { publicOnly?: boolean } = {},
): Promise<EventWithOwner | null> {
  const admin = createAdminClient();
  let query = admin
    .from("events")
    .select(`${EVENT_PUBLIC_COLUMNS}, owner_id`)
    .eq("slug", slug);
  if (options.publicOnly !== false) query = query.eq("is_public", true);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data as EventWithOwner | null) ?? null;
}

export function toPublicEvent(event: EventWithOwner): EventRecord {
  return {
    id: event.id,
    name: event.name,
    starts_at: event.starts_at,
    slug: event.slug,
    request_limit: event.request_limit,
    approval_mode: event.approval_mode,
    is_paused: event.is_paused,
    is_public: event.is_public,
    pin_required: event.pin_required,
    created_at: event.created_at,
  };
}

export async function loadEventRequests(
  eventId: string,
  options: {
    includePending: boolean;
    historyBefore?: string | null;
    historyBeforeId?: string | null;
    historyLimit?: number;
  },
): Promise<LoadedRequests> {
  const admin = createAdminClient();
  const historyLimit = Math.min(Math.max(options.historyLimit ?? HISTORY_PAGE_SIZE, 1), 100);
  const activeStatuses = options.includePending ? ACTIVE_HOST_STATUSES : ACTIVE_GUEST_STATUSES;
  const historyStatuses = options.includePending ? HISTORY_HOST_STATUSES : HISTORY_GUEST_STATUSES;

  const activeQuery = admin
    .from("song_requests")
    .select(REQUEST_PUBLIC_COLUMNS)
    .eq("event_id", eventId)
    .in("status", activeStatuses)
    .order("vote_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(ACTIVE_REQUEST_LIMIT);

  let historyQuery = admin
    .from("song_requests")
    .select(REQUEST_PUBLIC_COLUMNS)
    .eq("event_id", eventId)
    .in("status", historyStatuses)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(historyLimit + 1);
  if (options.historyBefore && options.historyBeforeId) {
    // Keyset pagination keeps rows that share the same created_at timestamp.
    historyQuery = historyQuery.or(historyKeysetFilter(options.historyBefore, options.historyBeforeId));
  } else if (options.historyBefore) {
    historyQuery = historyQuery.lt("created_at", options.historyBefore);
  }

  const [activeResult, historyResult] = await Promise.all([activeQuery, historyQuery]);
  if (activeResult.error) throw activeResult.error;
  if (historyResult.error) throw historyResult.error;

  const activeRows = (activeResult.data ?? []) as SongRequest[];
  const historyRows = (historyResult.data ?? []) as SongRequest[];
  const historyHasMore = historyRows.length > historyLimit;
  const historyPage = historyRows.slice(0, historyLimit);
  const lastHistoryRow = historyHasMore ? historyPage[historyPage.length - 1] : null;
  const historyNextBefore = lastHistoryRow?.created_at ?? null;
  const historyNextBeforeId = lastHistoryRow?.id ?? null;

  return {
    requests: [...activeRows, ...historyPage],
    historyHasMore,
    historyNextBefore,
    historyNextBeforeId,
  };
}
