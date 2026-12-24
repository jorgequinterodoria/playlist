import { describe, expect, it } from "vitest";
import { findNewlyPlayingOwnRequest } from "@/lib/guest-celebration";
import type { RequestStatus, SongRequest } from "@/lib/types";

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

describe("findNewlyPlayingOwnRequest", () => {
  const previous: ReadonlyMap<string, RequestStatus> = new Map([
    ["mine", "approved"],
    ["other", "approved"],
    ["already", "playing"],
  ]);

  it("detects when a request owned by this guest starts playing", () => {
    const requests = [song({ id: "mine", status: "playing" })];
    expect(findNewlyPlayingOwnRequest(requests, previous, new Set(["mine"]), new Set())?.id).toBe("mine");
  });

  it("ignores other guests' songs, already playing songs and repeated celebrations", () => {
    const other = [song({ id: "other", status: "playing" })];
    expect(findNewlyPlayingOwnRequest(other, previous, new Set(["mine"]), new Set())).toBeNull();

    const already = [song({ id: "already", status: "playing" })];
    expect(findNewlyPlayingOwnRequest(already, previous, new Set(["already"]), new Set())).toBeNull();

    const mine = [song({ id: "mine", status: "playing" })];
    expect(findNewlyPlayingOwnRequest(mine, previous, new Set(["mine"]), new Set(["mine"]))).toBeNull();
  });

  it("detects a song that appears as playing without a previously visible status", () => {
    const requests = [song({ id: "direct", status: "playing" })];
    expect(findNewlyPlayingOwnRequest(requests, new Map(), new Set(["direct"]), new Set())?.id).toBe("direct");
  });
});
