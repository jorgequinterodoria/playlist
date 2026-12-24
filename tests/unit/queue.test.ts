import { describe, expect, it } from "vitest";
import { filterDashboardRequests, orderGuestRequests, sortedQueue } from "@/lib/queue";
import type { SongRequest } from "@/lib/types";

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

describe("orderGuestRequests", () => {
  it("orders by votes, newest tie-breaker and played last", () => {
    const items = [
      song({ id: "played", status: "played", vote_count: 99 }),
      song({ id: "low", status: "approved", vote_count: 1, created_at: "2026-01-03T00:00:00.000Z" }),
      song({ id: "high-old", status: "approved", vote_count: 5, created_at: "2026-01-01T00:00:00.000Z" }),
      song({ id: "high-new", status: "playing", vote_count: 5, created_at: "2026-01-02T00:00:00.000Z" }),
      song({ id: "rejected", status: "rejected", vote_count: 50 }),
    ];

    expect(orderGuestRequests(items).map((item) => item.id)).toEqual([
      "high-new",
      "high-old",
      "low",
      "played",
    ]);
  });

  it("does not mutate the original array order", () => {
    const items = [
      song({ id: "a", vote_count: 1 }),
      song({ id: "b", vote_count: 10 }),
    ];
    orderGuestRequests(items);
    expect(items.map((item) => item.id)).toEqual(["a", "b"]);
  });
});

describe("sortedQueue", () => {
  it("prioritizes playing, pending, approved, played and rejected", () => {
    const items = [
      song({ id: "rejected", status: "rejected" }),
      song({ id: "played", status: "played" }),
      song({ id: "approved", status: "approved" }),
      song({ id: "pending", status: "pending" }),
      song({ id: "playing", status: "playing" }),
    ];
    expect(sortedQueue(items).map((item) => item.id)).toEqual([
      "playing",
      "pending",
      "approved",
      "played",
      "rejected",
    ]);
  });
});

describe("filterDashboardRequests", () => {
  const items = [
    song({ id: "one", title: "Bailando", artist: "Enrique Iglesias", requester: "Ana", status: "pending", vote_count: 2 }),
    song({ id: "two", title: "Despacito", artist: "Luis Fonsi", requester: "Luis", status: "approved", vote_count: 7 }),
  ];

  it("filters by status", () => {
    expect(filterDashboardRequests(items, "pending", "").map((item) => item.id)).toEqual(["one"]);
  });

  it("filters by title, artist or requester case-insensitively", () => {
    expect(filterDashboardRequests(items, "all", "FONSI").map((item) => item.id)).toEqual(["two"]);
    expect(filterDashboardRequests(items, "all", "ana").map((item) => item.id)).toEqual(["one"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterDashboardRequests(items, "all", "inexistente")).toEqual([]);
  });
});
