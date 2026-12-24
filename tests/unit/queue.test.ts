import { describe, expect, it } from "vitest";
import {
  filterDashboardRequests,
  orderGuestRequests,
  selectNowPlaying,
  selectUpcomingRequests,
  sortedQueue,
} from "@/lib/queue";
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

describe("TV queue selection", () => {
  const items = [
    song({ id: "playing", status: "playing", vote_count: 2 }),
    song({ id: "top", status: "approved", vote_count: 9, created_at: "2026-01-01T00:00:00.000Z" }),
    song({ id: "second", status: "approved", vote_count: 4, created_at: "2026-01-02T00:00:00.000Z" }),
    song({ id: "pending", status: "pending", vote_count: 99 }),
    song({ id: "played", status: "played", vote_count: 50 }),
    song({ id: "rejected", status: "rejected", vote_count: 60 }),
  ];

  it("selects the currently playing request", () => {
    expect(selectNowPlaying(items)?.id).toBe("playing");
    expect(selectNowPlaying(items.filter((item) => item.status !== "playing"))).toBeNull();
  });

  it("selects only approved upcoming requests ordered by votes and respects the limit", () => {
    expect(selectUpcomingRequests(items).map((item) => item.id)).toEqual(["top", "second"]);
    expect(selectUpcomingRequests(items, 1).map((item) => item.id)).toEqual(["top"]);
    expect(selectUpcomingRequests(items, 0)).toEqual([]);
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
