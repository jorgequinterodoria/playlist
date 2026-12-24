import type { EventRecord, RequestStatus, SongRequest } from "@/lib/types";

export type RealtimeChange<T> = {
  eventType: string;
  new?: Partial<T> | null;
  old?: Partial<T> | null;
};

const ACTIVE_HOST_STATUSES = new Set<RequestStatus>(["pending", "approved", "playing"]);
const GUEST_HIDDEN_STATUSES = new Set<RequestStatus>(["pending", "rejected"]);
const REQUEST_STATUSES = new Set<RequestStatus>(["pending", "approved", "playing", "played", "rejected"]);

export function isActiveHostStatus(status: RequestStatus) {
  return ACTIVE_HOST_STATUSES.has(status);
}

export function countOnlineGuests(presenceState: Record<string, unknown>) {
  return Object.keys(presenceState).filter((key) => !key.startsWith("host:") && !key.startsWith("tv:")).length;
}

export function mergeEventUpdate(current: EventRecord, row: Partial<EventRecord>): EventRecord {
  const next = { ...current };
  if (typeof row.name === "string") next.name = row.name;
  if (row.starts_at === null || typeof row.starts_at === "string") next.starts_at = row.starts_at;
  if (typeof row.slug === "string") next.slug = row.slug;
  if (typeof row.request_limit === "number") next.request_limit = row.request_limit;
  if (typeof row.approval_mode === "boolean") next.approval_mode = row.approval_mode;
  if (typeof row.is_paused === "boolean") next.is_paused = row.is_paused;
  if (typeof row.is_public === "boolean") next.is_public = row.is_public;
  if (typeof row.pin_required === "boolean") next.pin_required = row.pin_required;
  return next;
}

function parseRequestRow(value: Partial<SongRequest> | null | undefined): SongRequest | null {
  if (!value || typeof value.id !== "string" || !REQUEST_STATUSES.has(value.status as RequestStatus)) {
    return null;
  }
  if (typeof value.event_id !== "string" || typeof value.title !== "string") return null;
  return {
    id: value.id,
    event_id: value.event_id,
    title: value.title,
    artist: typeof value.artist === "string" ? value.artist : "",
    note: typeof value.note === "string" ? value.note : "",
    requester: typeof value.requester === "string" ? value.requester : "Invitado",
    status: value.status as RequestStatus,
    vote_count: typeof value.vote_count === "number" ? value.vote_count : 0,
    is_explicit: value.is_explicit === true,
    created_at: typeof value.created_at === "string" ? value.created_at : new Date().toISOString(),
    updated_at: typeof value.updated_at === "string" ? value.updated_at : new Date().toISOString(),
  };
}

function removeRequest(current: SongRequest[], id: unknown) {
  if (typeof id !== "string") return current;
  return current.filter((item) => item.id !== id);
}

function upsertRequest(current: SongRequest[], row: SongRequest) {
  const exists = current.some((item) => item.id === row.id);
  return exists ? current.map((item) => (item.id === row.id ? row : item)) : [row, ...current];
}

export function applyHostRequestChange(
  current: SongRequest[],
  change: RealtimeChange<SongRequest>,
): SongRequest[] {
  if (change.eventType === "DELETE") return removeRequest(current, change.old?.id);
  const row = parseRequestRow(change.new);
  return row ? upsertRequest(current, row) : current;
}

export function applyGuestRequestChange(
  current: SongRequest[],
  change: RealtimeChange<SongRequest>,
): SongRequest[] {
  if (change.eventType === "DELETE") return removeRequest(current, change.old?.id);
  const row = parseRequestRow(change.new);
  if (!row) return current;
  if (GUEST_HIDDEN_STATUSES.has(row.status)) return removeRequest(current, row.id);
  return upsertRequest(current, row);
}

export function reconcilePolledRequests(
  current: SongRequest[],
  polled: SongRequest[],
): SongRequest[] {
  const activePolled: SongRequest[] = [];
  const historyPolled: SongRequest[] = [];
  for (const item of polled) {
    if (isActiveHostStatus(item.status)) activePolled.push(item);
    else historyPolled.push(item);
  }
  const polledHistoryIds = new Set(historyPolled.map((item) => item.id));
  const polledActiveIds = new Set(activePolled.map((item) => item.id));
  const olderHistory = current.filter(
    (item) =>
      !isActiveHostStatus(item.status) &&
      !polledHistoryIds.has(item.id) &&
      !polledActiveIds.has(item.id),
  );
  return [...activePolled, ...historyPolled, ...olderHistory];
}
