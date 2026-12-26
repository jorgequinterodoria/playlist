import type { DjProfile, EventRecord, RequestStatus, SongRequest } from "@/lib/types";

export const DEFAULT_SUPERADMIN_EMAIL = "jquintedori@gmail.com";

export function parseSuperAdminEmails(raw: string | undefined = process.env.SUPERADMIN_EMAILS) {
  const source = raw?.trim() ? raw : DEFAULT_SUPERADMIN_EMAIL;
  return source
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isSuperAdminEmail(
  email: string | null | undefined,
  raw: string | undefined = process.env.SUPERADMIN_EMAILS,
) {
  if (!email) return false;
  return parseSuperAdminEmails(raw).includes(email.trim().toLowerCase());
}

export type AdminAuthUserInput = {
  id: string;
  email?: string | null;
  created_at?: string;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  is_anonymous?: boolean;
  app_metadata?: { provider?: string | null } | null;
};

export type AdminEventInput = EventRecord & { owner_id?: string | null };

export type AdminProfileInput = {
  user_id: string;
  artist_name: string | null;
  instagram: string | null;
  facebook: string | null;
};

export type AdminActivityInput = {
  id: number;
  created_at: string;
  actor_user_id: string | null;
  actor_email: string | null;
  event_id: string | null;
  type: string;
  summary: string;
  metadata?: Record<string, unknown> | null;
};

export type AdminUserSummary = {
  id: string;
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmedAt: string | null;
  isConfirmed: boolean;
  provider: string;
  isAnonymous: boolean;
  profile: DjProfile;
  eventCount: number;
  requestCount: number;
  voteCount: number;
};

export type AdminEventItem = EventRecord & {
  ownerId: string | null;
  ownerEmail: string | null;
  requestCount: number;
  voteCount: number;
  requests: SongRequest[];
};

export type AdminActivityItem = {
  id: number;
  createdAt: string;
  actorUserId: string | null;
  actorEmail: string | null;
  eventId: string | null;
  type: string;
  summary: string;
  metadata: Record<string, unknown>;
};

export type AdminStats = {
  users: number;
  events: number;
  requests: number;
  votes: number;
  pendingRequests: number;
  pausedEvents: number;
};

export type AdminOverview = {
  generatedAt: string;
  stats: AdminStats;
  users: AdminUserSummary[];
  events: AdminEventItem[];
  activity: AdminActivityItem[];
  activityAvailable: boolean;
};

export function buildAdminOverview(input: {
  users: AdminAuthUserInput[];
  events: AdminEventInput[];
  profiles: AdminProfileInput[];
  requests: SongRequest[];
  activity: AdminActivityInput[];
  activityAvailable?: boolean;
  now?: Date;
}): AdminOverview {
  const profileByUser = new Map(input.profiles.map((profile) => [profile.user_id, profile]));
  const requestsByEvent = new Map<string, SongRequest[]>();
  for (const request of input.requests) {
    const list = requestsByEvent.get(request.event_id) ?? [];
    list.push(request);
    requestsByEvent.set(request.event_id, list);
  }
  for (const list of requestsByEvent.values()) {
    list.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  }

  const users = [...input.users]
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
    .map((user) => {
      const profile = profileByUser.get(user.id);
      return {
        id: user.id,
        email: user.email ?? "Sin correo",
        createdAt: user.created_at ?? "",
        lastSignInAt: user.last_sign_in_at ?? null,
        emailConfirmedAt: user.email_confirmed_at ?? user.confirmed_at ?? null,
        isConfirmed: Boolean(user.email_confirmed_at ?? user.confirmed_at),
        provider: user.app_metadata?.provider ?? "email",
        isAnonymous: Boolean(user.is_anonymous),
        profile: {
          artistName: profile?.artist_name ?? "",
          instagram: profile?.instagram ?? "",
          facebook: profile?.facebook ?? "",
        },
        eventCount: 0,
        requestCount: 0,
        voteCount: 0,
      } satisfies AdminUserSummary;
    });

  const userById = new Map(users.map((user) => [user.id, user]));
  const events: AdminEventItem[] = [...input.events]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((event) => {
      const requests = requestsByEvent.get(event.id) ?? [];
      const requestCount = requests.length;
      const voteCount = requests.reduce((total, request) => total + request.vote_count, 0);
      const ownerEmail = event.owner_id ? userById.get(event.owner_id)?.email ?? null : null;
      if (event.owner_id) {
        const owner = userById.get(event.owner_id);
        if (owner) {
          owner.eventCount += 1;
          owner.requestCount += requestCount;
          owner.voteCount += voteCount;
        }
      }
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
        ownerId: event.owner_id ?? null,
        ownerEmail,
        requestCount,
        voteCount,
        requests,
      } satisfies AdminEventItem;
    });

  const activity: AdminActivityItem[] = input.activity
    .map((item) => ({
      id: item.id,
      createdAt: item.created_at,
      actorUserId: item.actor_user_id,
      actorEmail: item.actor_email,
      eventId: item.event_id,
      type: item.type,
      summary: item.summary,
      metadata: item.metadata ?? {},
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);

  return {
    generatedAt: (input.now ?? new Date()).toISOString(),
    stats: {
      users: users.length,
      events: events.length,
      requests: input.requests.length,
      votes: input.requests.reduce((total, request) => total + request.vote_count, 0),
      pendingRequests: input.requests.filter((request) => request.status === "pending").length,
      pausedEvents: events.filter((event) => event.is_paused).length,
    },
    users,
    events,
    activity,
    activityAvailable: input.activityAvailable !== false,
  };
}

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function filterAdminUsers(users: AdminUserSummary[], query: string) {
  const needle = normalize(query);
  if (!needle) return users;
  return users.filter((user) =>
    [user.email, user.id, user.profile.artistName, user.profile.instagram, user.profile.facebook]
      .some((value) => normalize(value).includes(needle)),
  );
}

export function matchingEventRequests(event: AdminEventItem, query: string) {
  const needle = normalize(query);
  if (!needle) return event.requests;
  return event.requests.filter((request) =>
    [request.title, request.artist, request.requester, request.note, request.status]
      .some((value) => normalize(value).includes(needle)),
  );
}

export function filterAdminEvents(events: AdminEventItem[], query: string) {
  const needle = normalize(query);
  if (!needle) return events;
  return events.filter((event) =>
    [event.name, event.slug, event.ownerEmail ?? "", event.ownerId ?? ""]
      .some((value) => normalize(value).includes(needle))
    || matchingEventRequests(event, query).length > 0,
  );
}

export function filterAdminActivity(activity: AdminActivityItem[], query: string) {
  const needle = normalize(query);
  if (!needle) return activity;
  return activity.filter((item) =>
    [item.summary, item.type, item.actorEmail ?? "", item.eventId ?? ""]
      .some((value) => normalize(value).includes(needle)),
  );
}

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  playing: "Sonando",
  played: "Reproducida",
  rejected: "Rechazada",
};

export const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  "user.registered": "Registro",
  "user.email_confirmed": "Correo",
  "user.signed_in": "Sesión",
  "user.deleted": "Cuenta",
  "profile.updated": "Perfil",
  "profile.deleted": "Perfil",
  "event.created": "Evento",
  "event.updated": "Evento",
  "event.deleted": "Evento",
  "request.created": "Pedido",
  "request.status_changed": "Estado",
  "request.updated": "Pedido",
  "request.deleted": "Pedido",
  "vote.added": "Voto",
  "vote.removed": "Voto",
};
