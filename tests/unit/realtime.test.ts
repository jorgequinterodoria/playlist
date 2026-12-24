import { describe, expect, it } from "vitest";
import {
  applyGuestRequestChange,
  applyHostRequestChange,
  countOnlineGuests,
  mergeEventUpdate,
  reconcilePolledRequests,
} from "@/lib/realtime";
import type { EventRecord, SongRequest } from "@/lib/types";

const baseEvent: EventRecord = {
  id: "event-1",
  name: "Boda de Ana y Luis",
  starts_at: null,
  slug: "boda-ana-luis",
  request_limit: 3,
  approval_mode: true,
  is_paused: false,
  is_public: true,
  pin_required: false,
  created_at: "2026-01-01T00:00:00.000Z",
};

function song(overrides: Partial<SongRequest> & { id: string }): SongRequest {
  return {
    event_id: "event-1",
    title: "Canción",
    artist: "Artista",
    note: "",
    requester: "Invitado",
    status: "approved",
    vote_count: 0,
    is_explicit: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("mergeEventUpdate", () => {
  it("merges public event fields while preserving identity and timestamps", () => {
    const merged = mergeEventUpdate(baseEvent, {
      id: "other-event",
      name: "Nueva fiesta",
      is_paused: true,
      pin_required: true,
      request_limit: 10,
      starts_at: "2026-06-15T03:00:00.000Z",
      created_at: "2030-01-01T00:00:00.000Z",
    });
    expect(merged).toEqual({
      ...baseEvent,
      name: "Nueva fiesta",
      is_paused: true,
      pin_required: true,
      request_limit: 10,
      starts_at: "2026-06-15T03:00:00.000Z",
    });
  });

  it("ignores malformed values from realtime payloads", () => {
    const merged = mergeEventUpdate(baseEvent, {
      name: 42 as unknown as string,
      is_paused: "yes" as unknown as boolean,
    });
    expect(merged).toEqual(baseEvent);
  });
});

describe("applyHostRequestChange", () => {
  it("inserts, updates and deletes requests including pending ones", () => {
    const inserted = applyHostRequestChange([], {
      eventType: "INSERT",
      new: song({ id: "pending-1", status: "pending" }),
    });
    expect(inserted.map((item) => item.id)).toEqual(["pending-1"]);

    const updated = applyHostRequestChange(inserted, {
      eventType: "UPDATE",
      new: { ...inserted[0], status: "playing", vote_count: 2 },
    });
    expect(updated[0]).toMatchObject({ status: "playing", vote_count: 2 });

    const deleted = applyHostRequestChange(updated, { eventType: "DELETE", old: { id: "pending-1" } });
    expect(deleted).toEqual([]);
  });

  it("ignores incomplete realtime rows", () => {
    const current = [song({ id: "one" })];
    expect(applyHostRequestChange(current, { eventType: "INSERT", new: { id: "broken" } })).toBe(current);
  });

  it("preserves the explicit flag and defaults legacy rows to false", () => {
    const explicit = applyHostRequestChange([], {
      eventType: "INSERT",
      new: song({ id: "explicit-1", is_explicit: true }),
    });
    expect(explicit[0].is_explicit).toBe(true);

    const legacy = applyHostRequestChange([], {
      eventType: "INSERT",
      new: { ...song({ id: "legacy-1" }), is_explicit: undefined },
    });
    expect(legacy[0].is_explicit).toBe(false);
  });
});

describe("applyGuestRequestChange", () => {
  it("adds visible requests and removes hidden or rejected ones", () => {
    const approved = applyGuestRequestChange([], {
      eventType: "INSERT",
      new: song({ id: "approved-1", status: "approved" }),
    });
    expect(approved.map((item) => item.id)).toEqual(["approved-1"]);

    const hidden = applyGuestRequestChange(approved, {
      eventType: "INSERT",
      new: song({ id: "pending-1", status: "pending" }),
    });
    expect(hidden.map((item) => item.id)).toEqual(["approved-1"]);

    const rejected = applyGuestRequestChange(approved, {
      eventType: "UPDATE",
      new: song({ id: "approved-1", status: "rejected" }),
    });
    expect(rejected).toEqual([]);

    const deleted = applyGuestRequestChange(approved, { eventType: "DELETE", old: { id: "approved-1" } });
    expect(deleted).toEqual([]);
  });
});

describe("countOnlineGuests", () => {
  it("counts guest presence keys and ignores host and TV screens", () => {
    expect(
      countOnlineGuests({
        "guest-a": [],
        "guest-b": [],
        "host:device-1": [],
        "tv:device-2": [],
      }),
    ).toBe(2);
    expect(countOnlineGuests({ "host:one": [], "tv:two": [] })).toBe(0);
  });
});

describe("reconcilePolledRequests", () => {
  it("syncs active requests, moves transitions to history and preserves older pages", () => {
    const current = [
      song({ id: "active-a", status: "pending", vote_count: 1 }),
      song({ id: "active-b", status: "approved", vote_count: 3 }),
      song({ id: "history-new", status: "played", created_at: "2026-01-03T00:00:00.000Z" }),
      song({ id: "history-old", status: "played", created_at: "2026-01-01T00:00:00.000Z" }),
    ];
    const polled = [
      song({ id: "active-a", status: "approved", vote_count: 2 }),
      song({ id: "history-new", status: "played", created_at: "2026-01-03T00:00:00.000Z" }),
      song({ id: "active-b", status: "played", vote_count: 3, created_at: "2026-01-04T00:00:00.000Z" }),
    ];

    const reconciled = reconcilePolledRequests(current, polled);
    expect(reconciled.map((item) => item.id)).toEqual([
      "active-a",
      "history-new",
      "active-b",
      "history-old",
    ]);
    expect(reconciled[0]).toMatchObject({ status: "approved", vote_count: 2 });
  });
});
