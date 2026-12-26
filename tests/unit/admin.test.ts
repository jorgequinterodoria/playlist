import { describe, expect, it } from "vitest";
import {
  ACTIVITY_TYPE_LABELS,
  buildAdminOverview,
  DEFAULT_SUPERADMIN_EMAIL,
  filterAdminActivity,
  filterAdminEvents,
  filterAdminUsers,
  isSuperAdminEmail,
  matchingEventRequests,
  parseSuperAdminEmails,
  REQUEST_STATUS_LABELS,
} from "@/lib/admin";
import type { SongRequest } from "@/lib/types";

const owner = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "jquintedori@gmail.com",
  created_at: "2026-01-01T10:00:00.000Z",
  last_sign_in_at: "2026-01-03T12:00:00.000Z",
  email_confirmed_at: "2026-01-01T10:05:00.000Z",
  app_metadata: { provider: "email" },
};

const dj = {
  id: "00000000-0000-4000-8000-000000000002",
  email: "dj@example.com",
  created_at: "2026-01-02T10:00:00.000Z",
  last_sign_in_at: null,
  email_confirmed_at: null,
  app_metadata: { provider: "email" },
};

const event = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Boda de Sofía & Dani",
  starts_at: "2026-05-16T21:00:00.000Z",
  slug: "boda-de-sofia-dani",
  request_limit: 5,
  approval_mode: true,
  is_paused: false,
  is_public: true,
  pin_required: false,
  created_at: "2026-01-02T11:00:00.000Z",
  owner_id: dj.id,
};

function request(overrides: Partial<SongRequest>): SongRequest {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    event_id: event.id,
    title: "September",
    artist: "Earth, Wind & Fire",
    note: "",
    requester: "Mariana",
    status: "approved",
    vote_count: 3,
    is_explicit: false,
    created_at: "2026-01-02T12:00:00.000Z",
    updated_at: "2026-01-02T12:00:00.000Z",
    ...overrides,
  };
}

describe("superadmin access", () => {
  it("defaults to the project owner email and normalizes case", () => {
    expect(DEFAULT_SUPERADMIN_EMAIL).toBe("jquintedori@gmail.com");
    expect(parseSuperAdminEmails(undefined)).toEqual([DEFAULT_SUPERADMIN_EMAIL]);
    expect(parseSuperAdminEmails("  JQuintedori@Gmail.com ")).toEqual(["jquintedori@gmail.com"]);
    expect(isSuperAdminEmail("JQUINTEDORI@gmail.com", undefined)).toBe(true);
    expect(isSuperAdminEmail("dj@example.com", undefined)).toBe(false);
    expect(isSuperAdminEmail(null, undefined)).toBe(false);
  });

  it("supports a comma-separated override", () => {
    expect(isSuperAdminEmail("otro@example.com", "a@example.com, otro@example.com")).toBe(true);
    expect(isSuperAdminEmail("jquintedori@gmail.com", "a@example.com")).toBe(false);
  });
});

describe("buildAdminOverview", () => {
  it("links users, events, request lists and activity with accurate totals", () => {
    const pending = request({
      id: "33333333-3333-4333-8333-333333333333",
      title: "Provenza",
      artist: "Karol G",
      requester: "Laura",
      status: "pending",
      vote_count: 0,
      created_at: "2026-01-02T13:00:00.000Z",
    });
    const overview = buildAdminOverview({
      users: [owner, dj],
      events: [event],
      profiles: [{ user_id: dj.id, artist_name: "DJ Dani", instagram: "@djdani", facebook: null }],
      requests: [request({}), pending],
      activity: [
        {
          id: 2,
          created_at: "2026-01-03T12:00:00.000Z",
          actor_user_id: owner.id,
          actor_email: owner.email,
          event_id: event.id,
          type: "user.signed_in",
          summary: "Inició sesión",
          metadata: null,
        },
        {
          id: 1,
          created_at: "2026-01-02T11:00:00.000Z",
          actor_user_id: dj.id,
          actor_email: dj.email,
          event_id: event.id,
          type: "event.created",
          summary: "Creó el evento «Boda de Sofía & Dani»",
          metadata: { slug: event.slug },
        },
      ],
      now: new Date("2026-01-04T00:00:00.000Z"),
    });

    expect(overview.generatedAt).toBe("2026-01-04T00:00:00.000Z");
    expect(overview.stats).toEqual({
      users: 2,
      events: 1,
      requests: 2,
      votes: 3,
      pendingRequests: 1,
      pausedEvents: 0,
    });
    expect(overview.activityAvailable).toBe(true);
    expect(overview.activity.map((item) => item.id)).toEqual([2, 1]);
    expect(overview.users[0].email).toBe("dj@example.com");
    expect(overview.users[0].isConfirmed).toBe(false);
    expect(overview.users[0].profile).toEqual({ artistName: "DJ Dani", instagram: "@djdani", facebook: "" });
    expect(overview.users[0].eventCount).toBe(1);
    expect(overview.users[0].requestCount).toBe(2);
    expect(overview.users[0].voteCount).toBe(3);
    expect(overview.users[1].isConfirmed).toBe(true);

    expect(overview.events[0].ownerEmail).toBe("dj@example.com");
    expect(overview.events[0].requestCount).toBe(2);
    expect(overview.events[0].voteCount).toBe(3);
    expect(overview.events[0].requests.map((item) => item.title)).toEqual(["Provenza", "September"]);
  });

  it("keeps the panel usable when activity logging is not installed yet", () => {
    const overview = buildAdminOverview({
      users: [owner],
      events: [],
      profiles: [],
      requests: [],
      activity: [],
      activityAvailable: false,
    });
    expect(overview.activityAvailable).toBe(false);
    expect(overview.activity).toEqual([]);
    expect(overview.stats.users).toBe(1);
  });
});

describe("admin filters", () => {
  const overview = buildAdminOverview({
    users: [owner, dj],
    events: [event],
    profiles: [{ user_id: dj.id, artist_name: "DJ Dani", instagram: "@djdani", facebook: null }],
    requests: [request({ title: "Not Like Us", artist: "Kendrick Lamar", requester: "Carlos", status: "playing", note: "¡Dale DJ!" })],
    activity: [
      {
        id: 1,
        created_at: "2026-01-02T11:00:00.000Z",
        actor_user_id: dj.id,
        actor_email: dj.email,
        event_id: event.id,
        type: "event.created",
        summary: "Creó el evento «Boda de Sofía & Dani»",
        metadata: {},
      },
    ],
  });

  it("search is case- and accent-insensitive", () => {
    expect(filterAdminUsers(overview.users, "sofia")).toHaveLength(0);
    expect(filterAdminUsers(overview.users, "DJ DANI").map((user) => user.email)).toEqual(["dj@example.com"]);
    expect(filterAdminEvents(overview.events, "sofia")).toHaveLength(1);
    expect(filterAdminEvents(overview.events, "kendrick")).toHaveLength(1);
    expect(filterAdminEvents(overview.events, "no-existe")).toHaveLength(0);
    expect(filterAdminActivity(overview.activity, "sofia")).toHaveLength(1);
    expect(filterAdminActivity(overview.activity, "dj@example.com")).toHaveLength(1);
  });

  it("finds matching songs inside an event list", () => {
    const matches = matchingEventRequests(overview.events[0], "dale dj");
    expect(matches.map((item) => item.title)).toEqual(["Not Like Us"]);
  });

  it("exposes readable labels for statuses and activity types", () => {
    expect(REQUEST_STATUS_LABELS.playing).toBe("Sonando");
    expect(ACTIVITY_TYPE_LABELS["user.signed_in"]).toBe("Sesión");
  });
});
