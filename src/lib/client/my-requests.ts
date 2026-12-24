"use client";

const STORAGE_PREFIX = "requestlive-my-requests:";
const MAX_REMEMBERED_REQUESTS = 50;
const memoryByEvent = new Map<string, Set<string>>();

function storageKey(eventId: string) {
  return `${STORAGE_PREFIX}${eventId}`;
}

export function parseStoredRequestIds(raw: string | null) {
  if (!raw) return new Set<string>();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(parsed.filter((id): id is string => typeof id === "string" && id.length > 0));
  } catch {
    return new Set<string>();
  }
}

export function appendRequestId(ids: Iterable<string>, requestId: string, limit = MAX_REMEMBERED_REQUESTS) {
  const next = new Set(ids);
  next.delete(requestId);
  next.add(requestId);
  while (next.size > Math.max(1, limit)) {
    const oldest = next.values().next().value;
    if (typeof oldest !== "string") break;
    next.delete(oldest);
  }
  return next;
}

export function getMyRequestIds(eventId: string) {
  try {
    const stored = parseStoredRequestIds(window.localStorage.getItem(storageKey(eventId)));
    const merged = new Set([...(memoryByEvent.get(eventId) ?? []), ...stored]);
    memoryByEvent.set(eventId, merged);
    return new Set(merged);
  } catch {
    return new Set(memoryByEvent.get(eventId) ?? []);
  }
}

export function rememberMyRequest(eventId: string, requestId: string) {
  const next = appendRequestId(getMyRequestIds(eventId), requestId);
  memoryByEvent.set(eventId, next);
  try {
    window.localStorage.setItem(storageKey(eventId), JSON.stringify([...next]));
  } catch {
    // Storage can be unavailable (private mode); memory keeps ownership for this session.
  }
  return new Set(next);
}
