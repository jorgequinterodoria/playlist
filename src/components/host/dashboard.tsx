"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, LoaderCircle, Pause, Play, Sparkles, Tv, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { DjProfileEditor } from "@/components/dj-profile-editor";
import { QrCard } from "@/components/qr-card";
import { EventOverview } from "@/components/host/event-overview";
import { EventSettings } from "@/components/host/event-settings";
import { DashboardHeader, HostKeyNotice } from "@/components/host/header";
import { Onboarding, type CreateEventInput, type OnboardingScreen } from "@/components/host/onboarding";
import { RequestQueue } from "@/components/host/request-queue";
import { authErrorMessage } from "@/lib/auth-messages";
import { getDeviceId } from "@/lib/client/device";
import { readJson } from "@/lib/client/http";
import type { EventSettingsForm } from "@/lib/event-form";
import {
  applyHostRequestChange,
  countOnlineGuests,
  mergeEventUpdate,
  reconcilePolledRequests,
  type RealtimeChange,
} from "@/lib/realtime";
import { getSupabaseBrowserClient, syncRealtimeAuth } from "@/lib/supabase/browser";
import type { DjProfile, EventRecord, EventResponse, RequestStatus, SongRequest } from "@/lib/types";

type DashboardPayload = EventResponse & { hostKey?: string; error?: string };
type DashboardProps = {
  userEmail: string;
  isSuperAdmin?: boolean;
  initialEvents: EventRecord[];
  initialProfile: DjProfile;
};

const HOST_SLUG_KEY = "requestlive-host-slug";
const HOST_TOKEN_KEY = "requestlive-host-key";

export function Dashboard({ userEmail, isSuperAdmin = false, initialEvents, initialProfile }: DashboardProps) {
  const router = useRouter();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [myEvents, setMyEvents] = useState<EventRecord[]>(initialEvents);
  const [profile, setProfile] = useState<DjProfile>(initialProfile);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [hostKey, setHostKey] = useState("");
  const [screen, setScreen] = useState<OnboardingScreen>("events");
  const [loading, setLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [onlineCount, setOnlineCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [showNewHostKey, setShowNewHostKey] = useState(false);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyNextBefore, setHistoryNextBefore] = useState<string | null>(null);
  const [historyNextBeforeId, setHistoryNextBeforeId] = useState<string | null>(null);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
  const pendingMutations = useRef(0);

  const authorizedFetch = useCallback(async (url: string, init: RequestInit = {}) => {
    return fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${hostKey}` },
      cache: "no-store",
    });
  }, [hostKey]);

  const loadEvent = useCallback(async (slug: string, key: string) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(slug)}`, {
        headers: { Authorization: `Bearer ${key}` },
        cache: "no-store",
      });
      const payload = await readJson<DashboardPayload>(response, "No se pudo abrir el evento.");
      if (!response.ok) throw new Error(payload.error ?? "No se pudo abrir el evento.");
      setEvent(payload.event);
      setRequests(payload.requests);
      setHistoryHasMore(Boolean(payload.historyHasMore));
      setHistoryNextBefore(payload.historyNextBefore ?? null);
      setHistoryNextBeforeId(payload.historyNextBeforeId ?? null);
      setHostKey(key);
      window.sessionStorage.setItem(HOST_SLUG_KEY, slug);
      window.sessionStorage.setItem(HOST_TOKEN_KEY, key);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo abrir el evento.");
      setEvent(null);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  async function saveProfile() {
    setSavingProfile(true);
    setProfileSaved(false);
    setError("");
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const payload = await readJson<{ profile?: DjProfile }>(response, "No se pudo guardar tu perfil.");
      if (!response.ok || !payload.profile) throw new Error(payload.error ?? "No se pudo guardar tu perfil.");
      setProfile(payload.profile);
      setProfileSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar tu perfil.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function withMutation<T>(operation: () => Promise<T>): Promise<T> {
    pendingMutations.current += 1;
    try {
      return await operation();
    } finally {
      pendingMutations.current -= 1;
    }
  }

  async function saveEventSettings(settings: EventSettingsForm): Promise<boolean> {
    if (!event) return false;
    setSavingSettings(true);
    setError("");
    try {
      const startsAt = settings.startsAt ? new Date(settings.startsAt) : null;
      if (startsAt && Number.isNaN(startsAt.getTime())) {
        throw new Error("La fecha del evento no es válida.");
      }
      const updatedEvent = await withMutation(async () => {
        const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update-settings",
            name: settings.name,
            startsAt: startsAt?.toISOString() ?? null,
            requestLimit: Number(settings.requestLimit),
            approvalMode: settings.approvalMode,
            pinRequired: settings.pinRequired,
            pin: settings.pin,
          }),
        });
        const payload = await readJson<{ event?: EventRecord }>(response, "No se pudieron guardar los ajustes.");
        if (!response.ok || !payload.event) {
          throw new Error(payload.error ?? "No se pudieron guardar los ajustes.");
        }
        return payload.event;
      });
      setEvent(updatedEvent);
      setMyEvents((current) => current.map((item) => item.id === updatedEvent.id ? updatedEvent : item));
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar los ajustes.");
      return false;
    } finally {
      setSavingSettings(false);
    }
  }

  useEffect(() => {
    const slug = window.sessionStorage.getItem(HOST_SLUG_KEY);
    const key = window.sessionStorage.getItem(HOST_TOKEN_KEY);
    if (!slug || !key) return;
    const timer = window.setTimeout(() => void loadEvent(slug, key), 0);
    return () => window.clearTimeout(timer);
  }, [loadEvent]);

  const currentEventId = event?.id;
  const currentSlug = event?.slug;

  useEffect(() => {
    if (!currentEventId) return;
    const supabase = getSupabaseBrowserClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function subscribe() {
      await syncRealtimeAuth(supabase);
      if (cancelled) return;
      channel = supabase
        .channel(`event:${currentEventId}`, { config: { presence: { key: `host:${getDeviceId()}` } } })
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "song_requests",
          filter: `event_id=eq.${currentEventId}`,
        }, (payload) => {
          setRequests((current) => applyHostRequestChange(current, payload as unknown as RealtimeChange<SongRequest>));
        })
        .on("postgres_changes", {
          event: "UPDATE",
          schema: "public",
          table: "events",
          filter: `id=eq.${currentEventId}`,
        }, (payload) => {
          const row = payload.new as Partial<EventRecord>;
          setEvent((current) => current ? mergeEventUpdate(current, row) : current);
          if (row.id) {
            setMyEvents((current) => current.map((item) => item.id === row.id ? mergeEventUpdate(item, row) : item));
          }
        })
        .on("presence", { event: "sync" }, () => {
          setOnlineCount(countOnlineGuests(channel?.presenceState() ?? {}));
        })
        .subscribe((status) => {
          setConnected(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") {
            void channel?.track({ role: "host", online_at: new Date().toISOString() });
          }
        });
    }

    void subscribe();
    return () => {
      cancelled = true;
      setConnected(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [currentEventId]);

  // Host-key sessions and dropped sockets fall back to polling so pending requests never go stale.
  useEffect(() => {
    if (!currentEventId || !currentSlug || (!hostKey && connected)) return;
    let cancelled = false;
    let inFlight = false;

    async function poll() {
      if (cancelled || inFlight || document.visibilityState === "hidden" || pendingMutations.current > 0) return;
      inFlight = true;
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(currentSlug!)}`, {
          headers: hostKey ? { Authorization: `Bearer ${hostKey}` } : {},
          cache: "no-store",
        });
        if (!response.ok) return;
        const payload = await readJson<DashboardPayload>(response, "No se pudo actualizar el evento.");
        if (cancelled || !payload.event) return;
        const polledEvent = payload.event;
        setEvent((current) => current ? mergeEventUpdate(current, polledEvent) : current);
        setMyEvents((current) => current.map((item) => item.id === polledEvent.id ? mergeEventUpdate(item, polledEvent) : item));
        setRequests((current) => reconcilePolledRequests(current, payload.requests ?? []));
      } catch {
        // Realtime or the next poll retries; transient polling failures stay silent.
      } finally {
        inFlight = false;
      }
    }

    const timer = window.setInterval(() => void poll(), hostKey ? 8_000 : 5_000);
    function handleVisibility() {
      if (document.visibilityState === "visible") void poll();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [currentEventId, currentSlug, hostKey, connected]);

  async function createEvent(input: CreateEventInput) {
    setCreating(true);
    setError("");
    try {
      let startsAt = "";
      if (input.startsAt) {
        const parsed = new Date(input.startsAt);
        if (Number.isNaN(parsed.getTime())) throw new Error("La fecha del evento no es válida.");
        startsAt = parsed.toISOString();
      }
      const response = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: input.name,
          slug: input.slug,
          startsAt,
          pin: input.pin,
          requestLimit: Number(input.requestLimit),
          approvalMode: input.approvalMode,
        }),
      });
      const payload = await readJson<DashboardPayload>(response, "No se pudo crear el evento.");
      if (!response.ok || !payload.event || !payload.hostKey) {
        throw new Error(payload.error ?? "No se pudo crear el evento.");
      }
      const createdEvent = payload.event;
      const opened = await loadEvent(createdEvent.slug, payload.hostKey);
      setMyEvents((current) => [createdEvent, ...current.filter((item) => item.id !== createdEvent.id)]);
      if (opened) setShowNewHostKey(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear el evento.");
    } finally {
      setCreating(false);
    }
  }

  async function mutateRequest(songRequest: SongRequest, status: RequestStatus) {
    if (!event) return;
    const previousStatus = songRequest.status;
    setError("");
    setRequests((current) => current.map((item) => item.id === songRequest.id ? { ...item, status } : item));
    try {
      await withMutation(async () => {
        const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/requests/${songRequest.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const payload = await readJson<{ request?: SongRequest }>(response, "No se pudo actualizar la canción.");
        if (!response.ok || !payload.request) throw new Error(payload.error ?? "No se pudo actualizar la canción.");
        setRequests((current) => current.map((item) => item.id === songRequest.id ? payload.request! : item));
      });
    } catch (cause) {
      setRequests((current) => current.map((item) => item.id === songRequest.id ? { ...item, status: previousStatus } : item));
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar la canción.");
    }
  }

  async function togglePause() {
    if (!event) return;
    const previousPaused = event.is_paused;
    const nextPaused = !previousPaused;
    setError("");
    setEvent((current) => current ? { ...current, is_paused: nextPaused } : current);
    setMyEvents((current) => current.map((item) => item.id === event.id ? { ...item, is_paused: nextPaused } : item));
    try {
      await withMutation(async () => {
        const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "pause", isPaused: nextPaused }),
        });
        const payload = await readJson<{ isPaused?: boolean }>(response, "No se pudo pausar el evento.");
        if (!response.ok) throw new Error(payload.error ?? "No se pudo pausar el evento.");
      });
    } catch (cause) {
      setEvent((current) => current ? { ...current, is_paused: previousPaused } : current);
      setMyEvents((current) => current.map((item) => item.id === event.id ? { ...item, is_paused: previousPaused } : item));
      setError(cause instanceof Error ? cause.message : "No se pudo pausar el evento.");
    }
  }

  async function clearHistory() {
    if (!event || !window.confirm("¿Eliminar del evento todo el historial reproducido y rechazado?")) return;
    setError("");
    try {
      await withMutation(async () => {
        const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "clear-history" }),
        });
        const payload = await readJson<{ ok?: boolean }>(response, "No se pudo limpiar el historial.");
        if (!response.ok) throw new Error(payload.error ?? "No se pudo limpiar el historial.");
      });
      setRequests((current) => current.filter((item) => item.status !== "played" && item.status !== "rejected"));
      setHistoryHasMore(false);
      setHistoryNextBefore(null);
      setHistoryNextBeforeId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo limpiar el historial.");
    }
  }

  async function loadMoreHistory() {
    if (!event || !historyNextBefore || loadingMoreHistory) return;
    setLoadingMoreHistory(true);
    setError("");
    try {
      const params = new URLSearchParams({ historyBefore: historyNextBefore });
      if (historyNextBeforeId) params.set("historyBeforeId", historyNextBeforeId);
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}?${params.toString()}`);
      const payload = await readJson<DashboardPayload>(response, "No se pudo cargar más historial.");
      if (!response.ok) throw new Error(payload.error ?? "No se pudo cargar más historial.");
      const older = payload.requests ?? [];
      setRequests((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        return [...current, ...older.filter((item) => !existingIds.has(item.id))];
      });
      setHistoryHasMore(Boolean(payload.historyHasMore));
      setHistoryNextBefore(payload.historyNextBefore ?? null);
      setHistoryNextBeforeId(payload.historyNextBeforeId ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar más historial.");
    } finally {
      setLoadingMoreHistory(false);
    }
  }

  async function deleteRequest(songRequest: SongRequest) {
    if (!event) return;
    setError("");
    try {
      await withMutation(async () => {
        const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/requests/${songRequest.id}`, { method: "DELETE" });
        const payload = await readJson<{ ok?: boolean }>(response, "No se pudo eliminar el pedido.");
        if (!response.ok) throw new Error(payload.error ?? "No se pudo eliminar el pedido.");
      });
      setRequests((current) => current.filter((item) => item.id !== songRequest.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar el pedido.");
    }
  }

  const eventUrl = event
    ? `${typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL ?? ""}/e/${event.slug}`
    : "";

  async function copyGuestLink() {
    try {
      await navigator.clipboard.writeText(eventUrl);
      setError("");
    } catch {
      setError("No se pudo copiar el enlace. Puedes copiarlo desde el panel del código QR.");
    }
  }

  async function copyHostKey() {
    try {
      await navigator.clipboard.writeText(hostKey);
    } catch {
      setError("No se pudo copiar la llave. Selecciónala y cópiala manualmente.");
    }
  }

  function clearHostSession() {
    window.sessionStorage.removeItem(HOST_SLUG_KEY);
    window.sessionStorage.removeItem(HOST_TOKEN_KEY);
    setEvent(null);
    setRequests([]);
    setHostKey("");
    setShowNewHostKey(false);
    setHistoryHasMore(false);
    setHistoryNextBefore(null);
    setHistoryNextBeforeId(null);
    setLoadingMoreHistory(false);
    setError("");
  }

  function signOut() {
    clearHostSession();
    setScreen("events");
  }

  async function signOutAccount() {
    const { error: signOutError } = await getSupabaseBrowserClient().auth.signOut();
    if (signOutError) {
      setError(authErrorMessage(signOutError));
      return;
    }
    window.sessionStorage.removeItem(HOST_SLUG_KEY);
    window.sessionStorage.removeItem(HOST_TOKEN_KEY);
    clearHostSession();
    setScreen("events");
    router.replace("/login");
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-cloud" role="status" aria-label="Cargando evento">
        <div className="flex flex-col items-center gap-3 text-sm text-muted">
          <LoaderCircle className="animate-spin text-violet" aria-hidden="true" />
          Cargando evento…
        </div>
      </main>
    );
  }

  if (!event) {
    return (
      <Onboarding
        userEmail={userEmail}
        isSuperAdmin={isSuperAdmin}
        events={myEvents}
        profile={profile}
        screen={screen}
        error={error}
        creating={creating}
        savingProfile={savingProfile}
        profileSaved={profileSaved}
        onScreenChange={(nextScreen) => { setScreen(nextScreen); setError(""); }}
        onProfileChange={(nextProfile) => { setProfile(nextProfile); setProfileSaved(false); }}
        onSaveProfile={() => void saveProfile()}
        onCreateEvent={createEvent}
        onOpenEvent={(slug, key) => { void loadEvent(slug, key); }}
        onSignOutAccount={() => void signOutAccount()}
      />
    );
  }

  return (
    <main className="min-h-screen bg-cloud">
      <DashboardHeader
        userEmail={userEmail}
        isSuperAdmin={isSuperAdmin}
        connected={connected}
        onCopyGuestLink={() => void copyGuestLink()}
        onSignOutHost={signOut}
        onSignOutAccount={() => void signOutAccount()}
      />
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="eyebrow">TU CABINA DE DJ</p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">{event.name}</h1>
            <p className="mt-1 flex items-center gap-2 text-xs text-muted">
              <span className="font-mono">/e/{event.slug}</span>
              {event.starts_at && (
                <>
                  <span className="text-line">·</span>
                  <span>{new Date(event.starts_at).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })}</span>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/e/${event.slug}/tv`} target="_blank" rel="noreferrer" className="button-subtle">
              <Tv size={15} aria-hidden="true" /> Modo TV
            </a>
            <button type="button" onClick={() => void togglePause()} className={`button-subtle ${event.is_paused ? "border-[#ead5aa] bg-[#fff8e9] text-[#835d23]" : ""}`}>
              {event.is_paused ? <Play size={15} /> : <Pause size={15} />}{event.is_paused ? "Reanudar pedidos" : "Pausar pedidos"}
            </button>
            <button type="button" onClick={() => void copyGuestLink()} className="button-primary"><ArrowUpRight size={15} /> Compartir evento</button>
          </div>
        </div>
        {showNewHostKey && (
          <HostKeyNotice hostKey={hostKey} onCopy={() => void copyHostKey()} onDismiss={() => setShowNewHostKey(false)} />
        )}
        {error && (
          <div role="alert" aria-live="assertive" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#f0caca] bg-[#fff3f1] px-4 py-3 text-sm text-[#8c352a]">
            {error}
            <button type="button" onClick={() => setError("")} aria-label="Cerrar error"><X size={16} aria-hidden="true" /></button>
          </div>
        )}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <EventOverview
              requests={requests}
              onlineCount={onlineCount}
              onFinishPlaying={(songRequest) => void mutateRequest(songRequest, "played")}
            />
            <RequestQueue
              requests={requests}
              historyHasMore={historyHasMore}
              loadingMoreHistory={loadingMoreHistory}
              onLoadMoreHistory={() => void loadMoreHistory()}
              onClearHistory={() => void clearHistory()}
              onMutateRequest={(songRequest, status) => void mutateRequest(songRequest, status)}
              onDeleteRequest={(songRequest) => void deleteRequest(songRequest)}
            />
          </div>
          <aside className="space-y-5">
            <QrCard url={eventUrl} profile={profile} />
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card">
              <DjProfileEditor
                profile={profile}
                saving={savingProfile}
                saved={profileSaved}
                onChange={(nextProfile) => { setProfile(nextProfile); setProfileSaved(false); }}
                onSave={() => void saveProfile()}
              />
            </section>
            <EventSettings
              key={event.id}
              event={event}
              saving={savingSettings}
              onSave={saveEventSettings}
              onTogglePause={() => void togglePause()}
            />
            <div className="rounded-2xl bg-[#e9e5ff] p-4 text-xs text-[#53458c]">
              <div className="flex items-center gap-2 font-semibold"><Sparkles size={15} /> Pista en vivo</div>
              <p className="mt-1.5 leading-5">Alguien que escanee tu QR podrá pedir y votar. La cola se actualiza al instante en todas las pantallas.</p>
            </div>
          </aside>
        </div>
        <footer className="flex items-center justify-between py-6 text-[10px] text-muted"><Brand /><span>By Jorge Quintero</span><span>RequestLive · Panel del anfitrión</span></footer>
      </div>
    </main>
  );
}
