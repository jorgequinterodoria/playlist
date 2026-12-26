"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  ListMusic,
  LockKeyhole,
  LogOut,
  MailCheck,
  Music2,
  Pause,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  ThumbsUp,
  UserRound,
  Users,
  XCircle,
  Eye,
} from "lucide-react";
import { Brand } from "@/components/brand";
import {
  ACTIVITY_TYPE_LABELS,
  REQUEST_STATUS_LABELS,
  filterAdminActivity,
  filterAdminEvents,
  filterAdminUsers,
  matchingEventRequests,
  type AdminActivityItem,
  type AdminEventItem,
  type AdminOverview,
  type AdminUserSummary,
} from "@/lib/admin";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { RequestStatus, SongRequest } from "@/lib/types";

type AdminTab = "users" | "events" | "activity";

const TABS: Array<{ id: AdminTab; label: string }> = [
  { id: "users", label: "Usuarios" },
  { id: "events", label: "Eventos y listas" },
  { id: "activity", label: "Actividad" },
];

const STATUS_ORDER: RequestStatus[] = ["pending", "approved", "playing", "played", "rejected"];

const FIELD_LABELS: Record<string, string> = {
  name: "nombre",
  starts_at: "fecha",
  request_limit: "límite por invitado",
  approval_mode: "aprobación manual",
  is_paused: "pausa",
  is_public: "visibilidad",
  pin_required: "PIN",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
}

function initials(email: string) {
  return email.trim().slice(0, 2).toUpperCase() || "RL";
}

function countStatuses(requests: SongRequest[]): Record<RequestStatus, number> {
  const counts: Record<RequestStatus, number> = {
    pending: 0,
    approved: 0,
    playing: 0,
    played: 0,
    rejected: 0,
  };
  for (const request of requests) counts[request.status] += 1;
  return counts;
}

function toggleId(setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) {
  setter((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
}

export function AdminDashboard({ adminEmail, data }: { adminEmail: string; data: AdminOverview }) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("users");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
  const [expandedEvents, setExpandedEvents] = useState<Set<string>>(new Set());
  const [refreshing, startRefresh] = useTransition();

  const filteredUsers = useMemo(() => filterAdminUsers(data.users, deferredQuery), [data.users, deferredQuery]);
  const filteredEvents = useMemo(() => filterAdminEvents(data.events, deferredQuery), [data.events, deferredQuery]);
  const filteredActivity = useMemo(() => filterAdminActivity(data.activity, deferredQuery), [data.activity, deferredQuery]);

  const confirmedUsers = data.users.filter((user) => user.isConfirmed).length;
  const eventsById = useMemo(() => new Map(data.events.map((event) => [event.id, event])), [data.events]);

  function changeTab(nextTab: AdminTab) {
    setTab(nextTab);
    setQuery("");
  }

  function openEvent(eventId: string) {
    setTab("events");
    setQuery("");
    setExpandedEvents((current) => new Set(current).add(eventId));
  }

  async function signOut() {
    await getSupabaseBrowserClient().auth.signOut().catch(() => null);
    router.replace("/login");
  }

  const searchPlaceholder =
    tab === "users"
      ? "Buscar correo, nombre artístico o redes..."
      : tab === "events"
        ? "Buscar evento, dueño, canción o invitado..."
        : "Buscar actividad, correo o tipo...";

  return (
    <main className="min-h-screen bg-cloud">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Inicio"><Brand /></Link>
            <span className="hidden h-6 w-px bg-line sm:block" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-lime">
              <ShieldCheck size={12} aria-hidden="true" /> Superadmin
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden max-w-52 truncate text-xs text-muted md:inline">{adminEmail}</span>
            <button
              type="button"
              onClick={() => startRefresh(() => router.refresh())}
              className="button-subtle"
              aria-label="Actualizar datos"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
            <Link href="/dashboard" className="button-subtle"><ArrowLeft size={14} aria-hidden="true" /> Mi panel</Link>
            <button type="button" onClick={() => void signOut()} className="button-quiet">
              <LogOut size={14} aria-hidden="true" /><span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow">CONTROL TOTAL</p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">Panel de superadmin</h1>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">
              Usuarios registrados, eventos, listas de canciones y actividad de toda la aplicación.
            </p>
          </div>
          <p className="text-[11px] text-muted">
            Datos actualizados: <time dateTime={data.generatedAt} suppressHydrationWarning>{formatDate(data.generatedAt)}</time>
          </p>
        </div>

        {!data.activityAvailable && (
          <section role="status" className="mt-5 flex gap-3 rounded-2xl border border-[#ead5aa] bg-[#fff8e9] p-4 text-xs leading-5 text-[#6d4b16]">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">El registro de actividad todavía no está activo.</p>
              <p className="mt-0.5">
                Vuelve a ejecutar <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-[10px]">schema.sql</code> en Supabase para crear la tabla y los triggers que guardan cada acción. Los usuarios, eventos y listas ya se muestran normalmente.
              </p>
            </div>
          </section>
        )}

        <section aria-label="Resumen general" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard icon={<Users size={18} />} label="Usuarios" value={data.stats.users} detail={`${confirmedUsers} con correo verificado`} tone="violet" />
          <StatCard icon={<CalendarDays size={18} />} label="Eventos" value={data.stats.events} detail={`${data.stats.pausedEvents} pausados`} tone="lime" />
          <StatCard icon={<ListMusic size={18} />} label="Pedidos" value={data.stats.requests} detail={`${data.stats.pendingRequests} pendientes de aprobar`} tone="amber" />
          <StatCard icon={<ThumbsUp size={18} />} label="Votos" value={data.stats.votes} detail="en las listas actuales" tone="rose" />
          <StatCard
            icon={<Activity size={18} />}
            label="Actividad"
            value={data.activityAvailable ? data.activity.length : "—"}
            detail={data.activityAvailable ? "acciones recientes" : "re-ejecuta schema.sql"}
            tone="slate"
          />
        </section>

        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Secciones del panel" className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-line bg-white p-1">
            {TABS.map((item) => {
              const count = item.id === "users" ? data.users.length : item.id === "events" ? data.events.length : data.activity.length;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => changeTab(item.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-[13px] ${
                    active ? "bg-ink text-white shadow-sm" : "text-muted hover:bg-cloud hover:text-ink"
                  }`}
                >
                  {item.label} <span className={`ml-1 text-[10px] ${active ? "text-white/65" : "text-muted"}`}>{count}</span>
                </button>
              );
            })}
          </div>
          <label className="relative block w-full lg:max-w-md">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Buscar en el panel"
              className="input-field input-icon-field"
            />
          </label>
        </div>

        <div className="mt-4">
          {tab === "users" && (
            <UsersTab
              users={filteredUsers}
              allEvents={data.events}
              adminEmail={adminEmail}
              expandedUsers={expandedUsers}
              onToggleUser={(id) => toggleId(setExpandedUsers, id)}
              onOpenEvent={openEvent}
              hasQuery={Boolean(deferredQuery.trim())}
            />
          )}
          {tab === "events" && (
            <EventsTab
              events={filteredEvents}
              expandedEvents={expandedEvents}
              onToggleEvent={(id) => toggleId(setExpandedEvents, id)}
              query={deferredQuery}
              onExpandAll={() => setExpandedEvents(new Set(filteredEvents.map((event) => event.id)))}
              onCollapseAll={() => setExpandedEvents(new Set())}
            />
          )}
          {tab === "activity" && (
            <ActivityTab
              activity={filteredActivity}
              eventsById={eventsById}
              available={data.activityAvailable}
              hasQuery={Boolean(deferredQuery.trim())}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  detail: string;
  tone: "violet" | "lime" | "amber" | "rose" | "slate";
}) {
  const tones: Record<typeof tone, string> = {
    violet: "bg-violet/10 text-violet",
    lime: "bg-lime/45 text-[#405a1c]",
    amber: "bg-[#f9edd4] text-[#6f4f10]",
    rose: "bg-[#ffe7e2] text-[#8a352a]",
    slate: "bg-cloud text-ink",
  };
  return (
    <article className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
        <span className={`grid size-9 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted">{detail}</p>
    </article>
  );
}

function UsersTab({
  users,
  allEvents,
  adminEmail,
  expandedUsers,
  onToggleUser,
  onOpenEvent,
  hasQuery,
}: {
  users: AdminUserSummary[];
  allEvents: AdminEventItem[];
  adminEmail: string;
  expandedUsers: Set<string>;
  onToggleUser: (id: string) => void;
  onOpenEvent: (eventId: string) => void;
  hasQuery: boolean;
}) {
  if (users.length === 0) {
    return <EmptyState icon={<Users size={20} />} title="Sin usuarios" text={hasQuery ? "No hay usuarios que coincidan con la búsqueda." : "Todavía no hay cuentas registradas."} />;
  }
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      {users.map((user) => {
        const open = expandedUsers.has(user.id);
        const userEvents = allEvents.filter((event) => event.ownerId === user.id);
        const profileBits = [
          user.profile.artistName,
          user.profile.instagram ? `IG ${user.profile.instagram}` : "",
          user.profile.facebook ? `FB ${user.profile.facebook}` : "",
        ].filter(Boolean);
        return (
          <article key={user.id} className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-violet/10 text-xs font-semibold text-violet">
                  {initials(user.email)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-all text-sm font-semibold">{user.email}</h2>
                    {user.email.toLowerCase() === adminEmail.toLowerCase() && (
                      <span className="status-pill status-playing"><ShieldCheck size={11} aria-hidden="true" /> Superadmin</span>
                    )}
                    {user.isAnonymous ? (
                      <span className="status-pill status-pending">Anónimo</span>
                    ) : user.isConfirmed ? (
                      <span className="status-pill status-approved"><MailCheck size={11} aria-hidden="true" /> Verificado</span>
                    ) : (
                      <span className="status-pill status-pending">Sin confirmar</span>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span>Alta: <time dateTime={user.createdAt} suppressHydrationWarning>{formatDate(user.createdAt)}</time></span>
                    <span>Último acceso: <time dateTime={user.lastSignInAt ?? undefined} suppressHydrationWarning>{formatDate(user.lastSignInAt)}</time></span>
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {profileBits.length ? `Perfil: ${profileBits.join(" · ")}` : "Perfil de DJ sin completar"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleUser(user.id)}
                aria-expanded={open}
                className="button-subtle shrink-0"
              >
                {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                <span className="hidden sm:inline">{open ? "Ocultar" : "Detalle"}</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Pill icon={<CalendarDays size={13} aria-hidden="true" />} label={`${user.eventCount} evento${user.eventCount === 1 ? "" : "s"}`} />
              <Pill icon={<ListMusic size={13} aria-hidden="true" />} label={`${user.requestCount} pedido${user.requestCount === 1 ? "" : "s"}`} />
              <Pill icon={<ThumbsUp size={13} aria-hidden="true" />} label={`${user.voteCount} voto${user.voteCount === 1 ? "" : "s"}`} />
              <Pill icon={<Clock size={13} aria-hidden="true" />} label={`Proveedor: ${user.provider}`} />
            </div>

            {open && (
              <div className="mt-4 border-t border-line pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold">Eventos de este usuario</p>
                  <span className="break-all font-mono text-[10px] text-muted">{user.id}</span>
                </div>
                {userEvents.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-cloud px-3 py-2.5 text-xs text-muted">Todavía no ha creado eventos.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {userEvents.map((event) => {
                      const counts = countStatuses(event.requests);
                      return (
                        <li key={event.id} className="rounded-xl border border-line bg-cloud/60 p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold">{event.name}</p>
                              <p className="mt-0.5 break-all font-mono text-[10px] text-muted">
                                /e/{event.slug} · <time dateTime={event.created_at} suppressHydrationWarning>{formatDate(event.created_at)}</time>
                              </p>
                            </div>
                            <button type="button" onClick={() => onOpenEvent(event.id)} className="button-subtle shrink-0 px-2.5 py-1.5 text-[10px]">
                              <Eye size={13} aria-hidden="true" /> Ver lista
                            </button>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                            <span>{event.requestCount} pedidos</span>
                            <span>·</span>
                            <span>{event.voteCount} votos</span>
                            <span>·</span>
                            <span>{counts.pending} pendientes</span>
                            <span>·</span>
                            <span>{counts.playing} sonando</span>
                            {event.is_paused && <span className="status-pill status-pending">Pausado</span>}
                            {!event.is_public && <span className="status-pill status-played">Privado</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function EventsTab({
  events,
  expandedEvents,
  onToggleEvent,
  query,
  onExpandAll,
  onCollapseAll,
}: {
  events: AdminEventItem[];
  expandedEvents: Set<string>;
  onToggleEvent: (id: string) => void;
  query: string;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}) {
  if (events.length === 0) {
    return <EmptyState icon={<CalendarDays size={20} />} title="Sin eventos" text={query.trim() ? "No hay eventos que coincidan con la búsqueda." : "Todavía no se ha creado ningún evento."} />;
  }
  const trimmedQuery = query.trim();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>{events.length} evento{events.length === 1 ? "" : "s"} · {events.reduce((total, event) => total + event.requestCount, 0)} pedidos en las listas</span>
        <div className="flex gap-2">
          <button type="button" onClick={onExpandAll} className="button-subtle px-2.5 py-1.5 text-[10px]">Expandir todos</button>
          <button type="button" onClick={onCollapseAll} className="button-subtle px-2.5 py-1.5 text-[10px]">Colapsar todos</button>
        </div>
      </div>
      {events.map((event) => {
        const open = expandedEvents.has(event.id);
        const counts = countStatuses(event.requests);
        const matches = trimmedQuery ? matchingEventRequests(event, query) : [];
        return (
          <article key={event.id} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="mr-1 text-base font-semibold tracking-tight">{event.name}</h2>
                  {event.is_paused ? (
                    <span className="status-pill status-pending"><Pause size={11} aria-hidden="true" /> Pausado</span>
                  ) : (
                    <span className="status-pill status-approved"><Radio size={11} aria-hidden="true" /> Activo</span>
                  )}
                  {event.approval_mode ? (
                    <span className="status-pill status-playing">Aprobación manual</span>
                  ) : (
                    <span className="status-pill status-approved">Auto-aprobado</span>
                  )}
                  {event.is_public ? (
                    <span className="status-pill status-played"><Globe size={11} aria-hidden="true" /> Público</span>
                  ) : (
                    <span className="status-pill status-rejected"><LockKeyhole size={11} aria-hidden="true" /> Privado</span>
                  )}
                  {event.pin_required && (
                    <span className="status-pill status-pending"><LockKeyhole size={11} aria-hidden="true" /> PIN</span>
                  )}
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                  <span className="font-mono">/e/{event.slug}</span>
                  <span>·</span>
                  <span>
                    Dueño: <span className="font-medium text-ink">{event.ownerEmail ?? (event.ownerId ? "Cuenta eliminada" : "Sin propietario")}</span>
                  </span>
                  <span>·</span>
                  <span>Creado: <time dateTime={event.created_at} suppressHydrationWarning>{formatDate(event.created_at)}</time></span>
                  {event.starts_at && (
                    <>
                      <span>·</span>
                      <span>Evento: <time dateTime={event.starts_at} suppressHydrationWarning>{formatDate(event.starts_at)}</time></span>
                    </>
                  )}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  Límite por invitado: {event.request_limit} · {event.requestCount} pedidos · {event.voteCount} votos
                </p>
                {trimmedQuery && matches.length > 0 && !open && (
                  <p className="mt-2 rounded-lg bg-[#f4f9e6] px-2.5 py-1.5 text-[11px] text-[#3f541e]">
                    Coincidencias en la lista: {matches.slice(0, 3).map((request) => `«${request.title}»`).join(", ")}
                    {matches.length > 3 ? ` +${matches.length - 3}` : ""}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {event.is_public && (
                  <Link href={`/e/${event.slug}`} target="_blank" rel="noreferrer" className="button-subtle">
                    <ExternalLink size={14} aria-hidden="true" /> Invitado
                  </Link>
                )}
                {event.is_public && (
                  <Link href={`/e/${event.slug}/tv`} target="_blank" rel="noreferrer" className="button-subtle">
                    <ExternalLink size={14} aria-hidden="true" /> TV
                  </Link>
                )}
                <button type="button" onClick={() => onToggleEvent(event.id)} aria-expanded={open} className="button-primary">
                  <ChevronDown size={14} className={open ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden="true" />
                  {open ? "Ocultar lista" : "Ver lista"} ({event.requestCount})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 bg-cloud/50 px-4 py-3 sm:px-5">
              {STATUS_ORDER.map((status) => (
                <span key={status} className={`status-pill status-${status}`}>
                  {REQUEST_STATUS_LABELS[status]} {counts[status]}
                </span>
              ))}
            </div>

            {open && (
              <div className="border-t border-line bg-white p-4 sm:p-5">
                {trimmedQuery && matches.length > 0 && matches.length < event.requests.length && (
                  <p className="mb-3 rounded-lg bg-[#f4f9e6] px-3 py-2 text-[11px] text-[#3f541e]">
                    Mostrando {matches.length} de {event.requests.length} pedidos que coinciden con la búsqueda.
                  </p>
                )}
                <RequestList requests={trimmedQuery && matches.length > 0 ? matches : event.requests} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function RequestList({ requests }: { requests: SongRequest[] }) {
  if (requests.length === 0) {
    return <p className="rounded-xl bg-cloud px-3 py-3 text-xs text-muted">Este evento todavía no tiene pedidos en su lista.</p>;
  }
  return (
    <ul className="space-y-2">
      {requests.map((request) => (
        <li key={request.id} className="grid gap-2 rounded-xl border border-line bg-cloud/40 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`status-pill status-${request.status}`}>{REQUEST_STATUS_LABELS[request.status]}</span>
              <p className="text-xs font-semibold">{request.title}</p>
              {request.is_explicit && <span className="status-pill status-rejected" title="Contenido explícito">E</span>}
            </div>
            <p className="mt-0.5 text-[11px] text-muted">{request.artist || "Artista no indicado"}</p>
            <p className="mt-1 text-[11px] text-muted">
              Pidió <span className="font-medium text-ink">{request.requester}</span>
              {request.note ? <> · «{request.note}»</> : null}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-muted">
              <span>Creado: <time dateTime={request.created_at} suppressHydrationWarning>{formatDate(request.created_at)}</time></span>
              <span>Actualizado: <time dateTime={request.updated_at} suppressHydrationWarning>{formatDate(request.updated_at)}</time></span>
            </p>
          </div>
          <div className="flex items-center gap-2 sm:flex-col sm:items-end">
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink">
              <ThumbsUp size={12} aria-hidden="true" /> {request.vote_count}
            </span>
            {request.is_explicit && <span className="text-[10px] text-muted">Explícita</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ActivityTab({
  activity,
  eventsById,
  available,
  hasQuery,
}: {
  activity: AdminActivityItem[];
  eventsById: Map<string, AdminEventItem>;
  available: boolean;
  hasQuery: boolean;
}) {
  if (!available) {
    return <EmptyState icon={<Activity size={20} />} title="Actividad sin activar" text="Ejecuta schema.sql actualizado en Supabase para empezar a registrar acciones." />;
  }
  if (activity.length === 0) {
    return <EmptyState icon={<Activity size={20} />} title="Sin actividad todavía" text={hasQuery ? "No hay acciones que coincidan con la búsqueda." : "Las acciones nuevas de usuarios, eventos, pedidos y votos aparecerán aquí."} />;
  }
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted">Mostrando las {activity.length} acciones más recientes.</p>
      <ol className="space-y-2">
        {activity.map((item) => {
          const event = item.eventId ? eventsById.get(item.eventId) : undefined;
          const details = activityDetails(item);
          const tone = activityTone(item.type);
          return (
            <li key={item.id} className="flex gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-card sm:p-4">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}>
                {activityIcon(item.type)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-cloud px-2 py-0.5 text-[10px] font-semibold text-muted">
                    {ACTIVITY_TYPE_LABELS[item.type] ?? item.type}
                  </span>
                  <p className="text-xs font-medium text-ink sm:text-[13px]">{item.summary}</p>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                  <span>{item.actorEmail ? item.actorEmail : event ? `Invitado · evento de ${event.ownerEmail ?? "DJ"}` : "Sistema / invitado"}</span>
                  <span>·</span>
                  <span><time dateTime={item.createdAt} suppressHydrationWarning>{formatDate(item.createdAt)}</time></span>
                  {event && (
                    <>
                      <span>·</span>
                      <Link href={`/e/${event.slug}`} target="_blank" rel="noreferrer" className="font-mono text-violet hover:underline">
                        /e/{event.slug}
                      </Link>
                    </>
                  )}
                </p>
                {details.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {details.map((detail) => (
                      <span key={detail} className="max-w-full truncate rounded-lg bg-cloud px-2 py-1 text-[10px] text-muted" title={detail}>
                        {detail}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function activityDetails(item: AdminActivityItem) {
  const meta = item.metadata;
  const details: string[] = [];
  if (typeof meta.requester === "string" && meta.requester) details.push(`Invitado: ${meta.requester}`);
  if (typeof meta.artist === "string" && meta.artist) details.push(`Artista: ${meta.artist}`);
  if (typeof meta.note === "string" && meta.note) details.push(`Nota: «${meta.note}»`);
  if (typeof meta.from === "string" && typeof meta.to === "string") {
    const from = REQUEST_STATUS_LABELS[meta.from as RequestStatus] ?? meta.from;
    const to = REQUEST_STATUS_LABELS[meta.to as RequestStatus] ?? meta.to;
    details.push(`${from} → ${to}`);
  }
  if (Array.isArray(meta.changed_fields)) {
    const fields = meta.changed_fields
      .filter((field): field is string => typeof field === "string")
      .map((field) => FIELD_LABELS[field] ?? field);
    if (fields.length) details.push(`Cambios: ${fields.join(", ")}`);
  }
  if (typeof meta.artist_name === "string" && meta.artist_name) details.push(`Nombre artístico: ${meta.artist_name}`);
  if (typeof meta.provider === "string" && meta.provider) details.push(`Método: ${meta.provider}`);
  if (typeof meta.is_explicit === "boolean" && meta.is_explicit) details.push("Contenido explícito");
  return details;
}

function activityTone(type: string) {
  if (type.startsWith("user.")) return "bg-violet/10 text-violet";
  if (type.startsWith("profile.")) return "bg-lime/45 text-[#405a1c]";
  if (type.startsWith("event.")) return "bg-[#e7e2ff] text-[#49378f]";
  if (type.startsWith("request.")) return "bg-[#f9edd4] text-[#6f4f10]";
  if (type.startsWith("vote.")) return "bg-[#ffe7e2] text-[#8a352a]";
  return "bg-cloud text-ink";
}

function activityIcon(type: string) {
  if (type.startsWith("user.")) return <UserRound size={16} aria-hidden="true" />;
  if (type.startsWith("profile.")) return <Music2 size={16} aria-hidden="true" />;
  if (type.startsWith("event.")) return <CalendarDays size={16} aria-hidden="true" />;
  if (type === "request.created" || type === "request.updated") return <ListMusic size={16} aria-hidden="true" />;
  if (type === "request.status_changed") return <CheckCircle2 size={16} aria-hidden="true" />;
  if (type === "request.deleted") return <XCircle size={16} aria-hidden="true" />;
  if (type.startsWith("vote.")) return <ThumbsUp size={16} aria-hidden="true" />;
  return <Activity size={16} aria-hidden="true" />;
}

function Pill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cloud/60 px-2.5 py-1 text-[10px] font-medium text-muted">
      {icon} {label}
    </span>
  );
}

function EmptyState({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-white/60 px-4 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-2xl bg-cloud text-muted">{icon}</span>
      <p className="mt-3 text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-5 text-muted">{text}</p>
    </div>
  );
}
