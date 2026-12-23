"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownWideNarrow, ArrowLeft, ArrowUpRight, Check, CheckCheck, CircleHelp, Clock3,
  Copy, Disc3, Headphones, LoaderCircle, LockKeyhole, LogIn, Music2, Pause, Play,
  Radio, Search, Settings2, ShieldCheck, Sparkles, Trash2, X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { QrCard } from "@/components/qr-card";
import { DjProfileEditor } from "@/components/dj-profile-editor";
import { RequestStatusPill } from "@/components/request-status";
import { getDeviceId } from "@/lib/client/device";
import { readJson } from "@/lib/client/http";
import { settingsFormFor, type EventSettingsForm } from "@/lib/event-form";
import { filterDashboardRequests } from "@/lib/queue";
import { authErrorMessage } from "@/lib/auth-messages";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { DjProfile, EventRecord, EventResponse, RequestStatus, SongRequest } from "@/lib/types";

type DashboardPayload = EventResponse & { hostKey?: string; error?: string };
const HOST_SLUG_KEY = "requestlive-host-slug";
const HOST_TOKEN_KEY = "requestlive-host-key";
const EMPTY_PROFILE: DjProfile = { artistName: "", instagram: "", facebook: "" };

export function Dashboard({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [myEvents, setMyEvents] = useState<EventRecord[]>([]);
  const [profile, setProfile] = useState<DjProfile>(EMPTY_PROFILE);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [hostKey, setHostKey] = useState("");
  const [screen, setScreen] = useState<"create" | "access" | "events" | "profile">("events");
  const [loading, setLoading] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus>("all");
  const [onlineCount, setOnlineCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [showNewHostKey, setShowNewHostKey] = useState(false);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyNextBefore, setHistoryNextBefore] = useState<string | null>(null);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", startsAt: "", pin: "", requestLimit: "3", approvalMode: true });
  const [settingsForm, setSettingsForm] = useState<EventSettingsForm>({
    name: "",
    startsAt: "",
    requestLimit: "3",
    approvalMode: true,
    pinRequired: false,
    pin: "",
  });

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
      setSettingsForm(settingsFormFor(payload.event));
      setEditingSettings(false);
      setRequests(payload.requests);
      setHistoryHasMore(Boolean(payload.historyHasMore));
      setHistoryNextBefore(payload.historyNextBefore ?? null);
      setHostKey(key);
      setScreen("create");
      window.sessionStorage.setItem(HOST_SLUG_KEY, slug);
      window.sessionStorage.setItem(HOST_TOKEN_KEY, key);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo abrir el evento.");
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const response = await fetch("/api/events", { cache: "no-store" });
      const payload = await readJson<{ events?: EventRecord[] }>(response, "No se pudieron cargar tus eventos.");
      if (!response.ok) throw new Error(payload.error ?? "No se pudieron cargar tus eventos.");
      setMyEvents(payload.events ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar tus eventos.");
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const response = await fetch("/api/profile", { cache: "no-store" });
      const payload = await readJson<{ profile?: DjProfile }>(response, "No se pudo cargar tu perfil.");
      if (!response.ok || !payload.profile) throw new Error(payload.error ?? "No se pudo cargar tu perfil.");
      setProfile(payload.profile);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar tu perfil.");
    } finally {
      setLoadingProfile(false);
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

  async function saveEventSettings(eventForm: React.FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    if (!event) return;
    setSavingSettings(true);
    setError("");
    try {
      const startsAt = settingsForm.startsAt ? new Date(settingsForm.startsAt) : null;
      if (startsAt && Number.isNaN(startsAt.getTime())) {
        throw new Error("La fecha del evento no es válida.");
      }
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-settings",
          name: settingsForm.name,
          startsAt: startsAt?.toISOString() ?? null,
          requestLimit: Number(settingsForm.requestLimit),
          approvalMode: settingsForm.approvalMode,
          pinRequired: settingsForm.pinRequired,
          pin: settingsForm.pin,
        }),
      });
      const payload = await readJson<{ event?: EventRecord }>(response, "No se pudieron guardar los ajustes.");
      const updatedEvent = payload.event;
      if (!response.ok || !updatedEvent) {
        throw new Error(payload.error ?? "No se pudieron guardar los ajustes.");
      }
      setEvent(updatedEvent);
      setMyEvents((current) => current.map((item) => item.id === updatedEvent.id ? updatedEvent : item));
      setSettingsForm(settingsFormFor(updatedEvent));
      setEditingSettings(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar los ajustes.");
    } finally {
      setSavingSettings(false);
    }
  }

  useEffect(() => {
    const eventsTimer = window.setTimeout(() => void loadMyEvents(), 0);
    const profileTimer = window.setTimeout(() => void loadProfile(), 0);
    const slug = window.sessionStorage.getItem(HOST_SLUG_KEY);
    const key = window.sessionStorage.getItem(HOST_TOKEN_KEY);
    const timer = window.setTimeout(() => {
      if (slug && key) void loadEvent(slug, key);
    }, 0);
    return () => {
      window.clearTimeout(eventsTimer);
      window.clearTimeout(profileTimer);
      window.clearTimeout(timer);
    };
  }, [loadEvent, loadMyEvents, loadProfile]);

  const currentEventId = event?.id;
  useEffect(() => {
    if (!currentEventId) return;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`event:${currentEventId}`, { config: { presence: { key: `host:${getDeviceId()}` } } })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "song_requests",
        filter: `event_id=eq.${currentEventId}`,
      }, (payload) => {
        if (payload.eventType === "DELETE") {
          setRequests((current) => current.filter((item) => item.id !== (payload.old as { id: string }).id));
          return;
        }
        const row = payload.new as SongRequest;
        setRequests((current) => {
          const exists = current.some((item) => item.id === row.id);
          return exists ? current.map((item) => item.id === row.id ? row : item) : [row, ...current];
        });
      })
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "events",
        filter: `id=eq.${currentEventId}`,
      }, (payload) => {
        const row = payload.new as Partial<EventRecord>;
        setEvent((current) => current ? { ...current, ...row } : current);
        if (row.id) {
          setMyEvents((current) => current.map((item) => item.id === row.id ? { ...item, ...row } : item));
        }
      })
      .on("presence", { event: "sync" }, () => {
        setOnlineCount(Math.max(0, Object.keys(channel.presenceState()).length - 1));
      })
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") {
          void channel.track({ role: "host", online_at: new Date().toISOString() });
        }
      });
    return () => {
      setConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [currentEventId]);

  const filteredRequests = useMemo(
    () => filterDashboardRequests(requests, statusFilter, query),
    [requests, statusFilter, query],
  );
  const liveCount = requests.filter((item) => ["pending", "approved", "playing"].includes(item.status)).length;
  const pendingCount = requests.filter((item) => item.status === "pending").length;
  const playingRequest = requests.find((item) => item.status === "playing");
  const eventUrl = typeof window !== "undefined" && event
    ? `${window.location.origin}/e/${event.slug}`
    : `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/e/${event?.slug ?? ""}`;

  async function createEvent(eventForm: React.FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    setCreating(true);
    setError("");
    try {
      const response = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          slug: form.slug,
          startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
          pin: form.pin,
          requestLimit: Number(form.requestLimit),
          approvalMode: form.approvalMode,
        }),
      });
      const payload = await readJson<DashboardPayload>(response, "No se pudo crear el evento.");
      if (!response.ok || !payload.event || !payload.hostKey) {
        throw new Error(payload.error ?? "No se pudo crear el evento.");
      }
      await loadEvent(payload.event.slug, payload.hostKey);
      setMyEvents((current) => [payload.event, ...current.filter((item) => item.id !== payload.event!.id)]);
      setShowNewHostKey(true);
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
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/requests/${songRequest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await readJson<{ request?: SongRequest }>(response, "No se pudo actualizar la canción.");
      if (!response.ok || !payload.request) throw new Error(payload.error ?? "No se pudo actualizar la canción.");
      setRequests((current) => current.map((item) => item.id === songRequest.id ? payload.request! : item));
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
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause", isPaused: nextPaused }),
      });
      const payload = await readJson<{ isPaused?: boolean }>(response, "No se pudo pausar el evento.");
      if (!response.ok) throw new Error(payload.error ?? "No se pudo pausar el evento.");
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
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear-history" }),
      });
      const payload = await readJson<{ ok?: boolean }>(response, "No se pudo limpiar el historial.");
      if (!response.ok) throw new Error(payload.error ?? "No se pudo limpiar el historial.");
      setRequests((current) => current.filter((item) => item.status !== "played" && item.status !== "rejected"));
      setHistoryHasMore(false);
      setHistoryNextBefore(null);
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
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/requests/${songRequest.id}`, { method: "DELETE" });
      const payload = await readJson<{ ok?: boolean }>(response, "No se pudo eliminar el pedido.");
      if (!response.ok) throw new Error(payload.error ?? "No se pudo eliminar el pedido.");
      setRequests((current) => current.filter((item) => item.id !== songRequest.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar el pedido.");
    }
  }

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

  function signOut() {
    window.sessionStorage.removeItem(HOST_SLUG_KEY);
    window.sessionStorage.removeItem(HOST_TOKEN_KEY);
    setEvent(null);
    setRequests([]);
    setHostKey("");
    setScreen("events");
  }

  async function signOutAccount() {
    const { error: signOutError } = await getSupabaseBrowserClient().auth.signOut();
    if (signOutError) {
      setError(authErrorMessage(signOutError));
      return;
    }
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
      <main className="min-h-screen bg-cloud px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <nav className="flex items-center justify-between"><Link href="/"><Brand /></Link><div className="flex items-center gap-2"><span className="hidden text-xs text-muted sm:inline">{userEmail}</span><button type="button" onClick={() => void signOutAccount()} className="button-quiet"><LockKeyhole size={15} aria-hidden="true" /> Cerrar sesión</button></div></nav>
          <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-[1.05fr_.95fr] md:items-center md:gap-12">
            <section>
              <span className="inline-flex items-center gap-2 rounded-full bg-lime/50 px-3 py-1.5 text-xs font-medium text-ink"><Radio size={14} /> Tu evento, tu ritmo</span>
              <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">Que la próxima canción sea <span className="text-violet">de todos.</span></h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted">Crea una página para tu evento y deja que tus invitados envíen canciones desde cualquier teléfono.</p>
              <div className="mt-7 flex flex-wrap gap-4 text-xs text-muted"><span className="flex items-center gap-2"><ShieldCheck size={16} className="text-violet" /> Tus controles son privados</span><span className="flex items-center gap-2"><Sparkles size={16} className="text-violet" /> Cola en tiempo real</span></div>
            </section>
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
              <div className="mb-5 flex gap-2 rounded-xl bg-cloud p-1">
                <button type="button" aria-pressed={screen === "events"} onClick={() => { setScreen("events"); setError(""); }} className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium sm:text-sm ${screen === "events" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Mis eventos</button>
                <button type="button" aria-pressed={screen === "create"} onClick={() => { setScreen("create"); setError(""); }} className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium sm:text-sm ${screen === "create" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Crear evento</button>
                <button type="button" aria-pressed={screen === "profile"} onClick={() => { setScreen("profile"); setError(""); }} className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium sm:text-sm ${screen === "profile" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Perfil</button>
                <button type="button" aria-pressed={screen === "access"} onClick={() => { setScreen("access"); setError(""); }} className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium sm:text-sm ${screen === "access" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Con llave</button>
              </div>
              {error && <p role="alert" aria-live="assertive" className="mb-4 rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
              {screen === "events" ? (
                <div>
                  <div className="flex items-center justify-between gap-3"><div><p className="text-lg font-semibold">Tus eventos</p><p className="mt-1 text-xs text-muted">Solo tú puedes administrar los eventos de esta cuenta.</p></div><button onClick={() => setScreen("create")} className="button-primary shrink-0"><Sparkles size={14} /> Crear</button></div>
                  {loadingEvents ? <div role="status" aria-label="Cargando eventos" className="grid min-h-32 place-items-center"><LoaderCircle size={20} className="animate-spin text-violet" aria-hidden="true" /></div> : myEvents.length ? (
                    <div className="mt-4 space-y-2">{myEvents.map((item) => <button type="button" key={item.id} onClick={() => void loadEvent(item.slug, "")} className="flex w-full items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 text-left transition hover:border-violet/40 hover:bg-violet/[.03]"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{item.name}</span><span className="mt-1 block truncate text-xs text-muted">/e/{item.slug}</span></span><ArrowUpRight size={16} className="shrink-0 text-violet" aria-hidden="true" /></button>)}</div>
                  ) : <div className="mt-4 rounded-xl bg-cloud px-4 py-6 text-center"><p className="text-sm font-medium">Aún no tienes eventos</p><p className="mt-1 text-xs text-muted">Crea uno y quedará guardado en tu cuenta.</p></div>}
                </div>
              ) : screen === "create" ? (
                <form onSubmit={createEvent} className="space-y-3.5">
                  <label className="field-label block">Nombre del evento *
                    <input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej. Boda de Ana y Luis" className="input-field mt-1.5" />
                  </label>
                  <label className="field-label block">Enlace corto <span className="font-normal text-muted">(opcional)</span>
                    <span className="mt-1.5 flex overflow-hidden rounded-xl border border-line focus-within:border-violet">
                      <span className="flex items-center border-r border-line bg-cloud px-3 text-xs text-muted">/e/</span>
                      <input maxLength={54} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="boda-ana-luis" className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm outline-none" />
                    </span>
                  </label>
                  <label className="field-label block">Fecha y hora <span className="font-normal text-muted">(opcional)</span>
                    <input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} className="input-field mt-1.5" />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="field-label">Límite/persona
                      <select value={form.requestLimit} onChange={(e) => setForm({ ...form, requestLimit: e.target.value })} className="input-field mt-1.5">
                        {[1, 2, 3, 5, 10, 20].map((value) => <option key={value} value={value}>{value} canciones</option>)}
                      </select>
                    </label>
                    <label className="field-label">PIN opcional
                      <input minLength={4} maxLength={12} value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} placeholder="Sin PIN" className="input-field mt-1.5" />
                    </label>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-cloud px-3.5 py-3">
                    <input type="checkbox" checked={form.approvalMode} onChange={(e) => setForm({ ...form, approvalMode: e.target.checked })} className="mt-0.5 accent-[#6c59c5]" />
                    <span><span className="block text-xs font-semibold">Aprobar pedidos manualmente</span><span className="mt-0.5 block text-[11px] leading-4 text-muted">Si lo desactivas, entran directo a la cola.</span></span>
                  </label>
                  <button disabled={creating} className="button-primary w-full py-3">{creating ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />} {creating ? "Creando..." : "Crear mi evento"}</button>
                  <p className="text-center text-[10px] text-muted">El evento quedará asociado a tu cuenta. También recibirás una llave de acceso alternativa.</p>
                </form>
              ) : screen === "profile" ? (
                <DjProfileEditor
                  profile={profile}
                  loading={loadingProfile}
                  saving={savingProfile}
                  saved={profileSaved}
                  onChange={(nextProfile) => { setProfile(nextProfile); setProfileSaved(false); }}
                  onSave={() => void saveProfile()}
                />
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); void loadEvent((e.currentTarget.elements.namedItem("slug") as HTMLInputElement).value.trim(), (e.currentTarget.elements.namedItem("key") as HTMLInputElement).value.trim()); }} className="space-y-3.5">
                  <div><p className="text-lg font-semibold">Recupera tu panel</p><p className="mt-1 text-xs text-muted">Usa el enlace y la llave privada que se mostraron al crear el evento.</p></div>
                  <label className="field-label block">Enlace corto
                    <input name="slug" required placeholder="boda-ana-luis" className="input-field mt-1.5" />
                  </label>
                  <label className="field-label block">Llave de anfitrión
                    <input name="key" required type="password" autoComplete="off" placeholder="Pega tu llave privada" className="input-field mt-1.5" />
                  </label>
                  <button className="button-primary w-full py-3"><LogIn size={16} /> Abrir mi evento</button>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>
    );
  }

  const activeFilters: Array<"all" | RequestStatus> = ["all", "pending", "approved", "playing", "played", "rejected"];
  const filterLabels: Record<"all" | RequestStatus, string> = { all: "Todo", pending: "Pendientes", approved: "En cola", playing: "Sonando", played: "Reproducidas", rejected: "Rechazadas" };

  return (
    <main className="min-h-screen bg-cloud">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-360 items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><Link href="/" aria-label="Inicio"><Brand /></Link><span className="hidden h-6 w-px bg-line sm:block" /><span className="hidden text-xs text-muted sm:block">Panel del anfitrión</span></div>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-40 truncate text-xs text-muted lg:block">{userEmail}</span>
            <span className="flex items-center gap-1.5 rounded-full bg-lime/30 px-2.5 py-1.5 text-[10px] font-medium text-ink sm:px-3 sm:text-xs"><span className={`live-dot ${connected ? "" : "opacity-40"}`} /> {connected ? "En vivo" : "Conectando"}</span>
            <button onClick={() => void copyGuestLink()} className="button-subtle hidden sm:flex"><Copy size={15} /> Copiar enlace</button>
            <button type="button" onClick={signOut} className="button-quiet px-2.5 text-xs" title="Volver a mis eventos" aria-label="Volver a mis eventos"><ArrowLeft size={15} aria-hidden="true" /><span className="hidden sm:inline" aria-hidden="true">Mis eventos</span></button>
            <button type="button" onClick={() => void signOutAccount()} className="button-quiet px-2.5 text-xs" title="Cerrar sesión" aria-label="Cerrar sesión"><LockKeyhole size={15} aria-hidden="true" /><span className="hidden sm:inline" aria-hidden="true">Salir</span></button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div><p className="eyebrow">TU CABINA DE DJ</p><h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">{event.name}</h1><p className="mt-1 flex items-center gap-2 text-xs text-muted"><span className="font-mono">/e/{event.slug}</span>{event.starts_at && <><span className="text-line">·</span><span>{new Date(event.starts_at).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })}</span></>}</p></div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void togglePause()} className={`button-subtle ${event.is_paused ? "border-[#ead5aa] bg-[#fff8e9] text-[#835d23]" : ""}`}>{event.is_paused ? <Play size={15} /> : <Pause size={15} />}{event.is_paused ? "Reanudar pedidos" : "Pausar pedidos"}</button>
            <button onClick={() => void copyGuestLink()} className="button-primary"><ArrowUpRight size={15} /> Compartir evento</button>
          </div>
        </div>
        {showNewHostKey && (
          <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#e7d99a] bg-[#fff9df] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><p className="text-sm font-semibold text-[#594a1d]">Guarda tu llave privada de anfitrión</p><p className="mt-1 text-xs text-[#756737]">Se necesita para recuperar este panel. No la compartas con invitados.</p><code className="mt-2 block break-all rounded-lg bg-white/70 px-2.5 py-2 font-mono text-[10px] text-[#514a38]">{hostKey}</code></div>
            <div className="flex shrink-0 gap-2"><button onClick={() => void copyHostKey()} className="button-subtle"><Copy size={14} /> Copiar llave</button><button onClick={() => setShowNewHostKey(false)} className="button-quiet" aria-label="Cerrar aviso"><X size={15} /></button></div>
          </section>
        )}
        {error && <div role="alert" aria-live="assertive" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#f0caca] bg-[#fff3f1] px-4 py-3 text-sm text-[#8c352a]">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar error"><X size={16} aria-hidden="true" /></button></div>}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumen del evento">
              <span className="sr-only" role="status" aria-live="polite">{liveCount} en la cola, {pendingCount} por aprobar.</span>
              {[
                { label: "En la cola", value: liveCount, icon: Music2, tone: "bg-violet/10 text-violet" },
                { label: "Por aprobar", value: pendingCount, icon: Clock3, tone: "bg-[#f6e5c4] text-[#916419]" },
                { label: "Invitados activos", value: onlineCount, icon: Radio, tone: "bg-[#e3edcc] text-[#536b2d]" },
                { label: "Ahora suena", value: playingRequest ? "1" : "—", icon: Headphones, tone: "bg-[#ddd9ff] text-violet" },
              ].map(({ label, value, icon: Icon, tone }) => (
                <article key={label} className="rounded-2xl border border-line bg-white p-3.5 shadow-sm sm:p-4">
                  <span className={`grid size-8 place-items-center rounded-xl ${tone}`}><Icon size={16} /></span>
                  <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p><p className="mt-0.5 text-[11px] text-muted sm:text-xs">{label}</p>
                </article>
              ))}
            </section>
            {playingRequest && (
              <section className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-card">
                <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-lime" aria-hidden="true"><Disc3 size={19} className="animate-[spin_8s_linear_infinite]" /></span>
                <div className="min-w-0 flex-1"><p className="text-[9px] uppercase tracking-[.16em] text-white/70">Sonando ahora</p><p className="truncate text-sm font-medium">{playingRequest.title} <span className="font-normal text-white/70">· {playingRequest.artist}</span></p></div>
                <button type="button" onClick={() => void mutateRequest(playingRequest, "played")} className="button-on-dark"><Check size={14} aria-hidden="true" /> Terminó</button>
              </section>
            )}
            <section className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
              <div className="border-b border-line p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div><h2 className="text-lg font-semibold">Cola de canciones</h2><p className="mt-0.5 text-xs text-muted">Ordenada por votos y prioridad de reproducción</p></div>
                  <button onClick={() => void clearHistory()} className="button-quiet shrink-0 text-xs"><Trash2 size={14} /><span className="hidden sm:inline">Limpiar historial</span><span className="sm:hidden">Limpiar</span></button>
                </div>
                <label className="relative mt-4 block">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar canción, artista o persona..." aria-label="Buscar pedidos" className="input-field input-icon-field h-10" />
                </label>
                <div className="hide-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
                  {activeFilters.map((filter) => (
                    <button type="button" key={filter} aria-pressed={statusFilter === filter} onClick={() => setStatusFilter(filter)} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${statusFilter === filter ? "bg-ink text-white" : "bg-cloud text-muted hover:bg-line/60"}`}>{filterLabels[filter]}{filter === "pending" && pendingCount > 0 && <span className="ml-1.5 rounded-full bg-lime px-1.5 py-0.5 text-[9px] text-ink">{pendingCount}</span>}</button>
                  ))}
                </div>
              </div>
              {filteredRequests.length === 0 ? (
                <div className="px-5 py-14 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-cloud text-muted"><ArrowDownWideNarrow size={20} /></span><p className="mt-3 text-sm font-medium">{requests.length ? "No hay resultados con este filtro" : "Todavía no hay pedidos"}</p><p className="mt-1 text-xs text-muted">{requests.length ? "Prueba otra búsqueda o estado." : "Comparte el QR para invitar a la gente a pedir canciones."}</p></div>
              ) : (
                <div className="divide-y divide-line/70">
                  {filteredRequests.map((item) => (
                    <article key={item.id} className={`flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 ${item.status === "playing" ? "bg-violet/[.035]" : ""}`}>
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${item.status === "playing" ? "bg-violet text-white" : item.status === "pending" ? "bg-[#f6e5c4] text-[#916419]" : "bg-cloud text-ink"}`}>{item.status === "playing" ? <Disc3 size={18} /> : <Music2 size={18} />}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{item.title}</p><RequestStatusPill status={item.status} /></div>
                        <p className="mt-1 truncate text-xs text-muted">{item.artist || "Artista desconocido"} <span className="px-1 text-line">·</span> pedido por {item.requester} {item.note && <span className="italic">· “{item.note}”</span>}</p>
                        <p className="mt-1 text-[10px] text-muted">{new Date(item.created_at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="flex items-center gap-1 text-xs font-semibold text-violet"><ArrowUpRight size={14} />{item.vote_count}</span>
                        {item.status === "pending" && <button type="button" title="Aprobar pedido" aria-label={`Aprobar ${item.title}`} onClick={() => void mutateRequest(item, "approved")} className="action-icon bg-[#e7f2d5] text-[#486321] hover:bg-[#d8eabd]"><CheckCheck size={16} aria-hidden="true" /></button>}
                        {(item.status === "pending" || item.status === "approved") && <button type="button" title="Reproducir ahora" aria-label={`Reproducir ahora ${item.title}`} onClick={() => void mutateRequest(item, "playing")} className="action-icon bg-ink text-white hover:bg-violet"><Play size={15} fill="currentColor" aria-hidden="true" /></button>}
                        {item.status === "playing" && <button type="button" title="Marcar como reproducida" aria-label={`Marcar como reproducida ${item.title}`} onClick={() => void mutateRequest(item, "played")} className="action-icon bg-cloud text-ink hover:bg-line"><Check size={16} aria-hidden="true" /></button>}
                        {item.status !== "rejected" && item.status !== "played" && <button type="button" title="Rechazar / ocultar" aria-label={`Rechazar ${item.title}`} onClick={() => void mutateRequest(item, "rejected")} className="action-icon bg-[#fff0ee] text-[#a14337] hover:bg-[#ffe0da]"><X size={16} aria-hidden="true" /></button>}
                        {(item.status === "played" || item.status === "rejected") && <button type="button" title="Eliminar del historial" aria-label={`Eliminar del historial ${item.title}`} onClick={() => void deleteRequest(item)} className="action-icon bg-cloud text-muted hover:text-[#a14337]"><Trash2 size={15} aria-hidden="true" /></button>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {historyHasMore && (
                <div className="border-t border-line p-3 text-center">
                  <button type="button" onClick={() => void loadMoreHistory()} disabled={loadingMoreHistory} className="button-subtle">
                    {loadingMoreHistory ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <ArrowDownWideNarrow size={14} aria-hidden="true" />}
                    {loadingMoreHistory ? "Cargando historial..." : "Cargar pedidos anteriores"}
                  </button>
                </div>
              )}
            </section>
          </div>
          <aside className="space-y-5">
            <QrCard url={eventUrl} profile={profile} profileLoading={loadingProfile} />
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card">
              <DjProfileEditor
                profile={profile}
                loading={loadingProfile}
                saving={savingProfile}
                saved={profileSaved}
                onChange={(nextProfile) => { setProfile(nextProfile); setProfileSaved(false); }}
                onSave={() => void saveProfile()}
              />
            </section>
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card">
              <div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">AJUSTES</p><h2 className="mt-1 font-semibold">Tu evento</h2></div><Settings2 size={17} className="text-muted" /></div>
              {editingSettings ? (
                <form onSubmit={saveEventSettings} className="space-y-3">
                  <label className="field-label block">Nombre del evento
                    <input required minLength={2} maxLength={100} value={settingsForm.name} onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })} className="input-field mt-1.5" />
                  </label>
                  <label className="field-label block">Fecha y hora <span className="font-normal text-muted">(opcional)</span>
                    <input type="datetime-local" value={settingsForm.startsAt} onChange={(e) => setSettingsForm({ ...settingsForm, startsAt: e.target.value })} className="input-field mt-1.5" />
                  </label>
                  <label className="field-label block">Límite por persona
                    <input type="number" required min={1} max={20} step={1} value={settingsForm.requestLimit} onChange={(e) => setSettingsForm({ ...settingsForm, requestLimit: e.target.value })} className="input-field mt-1.5" />
                  </label>
                  <label className="field-label block">Modo de pedidos
                    <select value={settingsForm.approvalMode ? "approval" : "direct"} onChange={(e) => setSettingsForm({ ...settingsForm, approvalMode: e.target.value === "approval" })} className="input-field mt-1.5">
                      <option value="approval">Con aprobación</option>
                      <option value="direct">Cola directa</option>
                    </select>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-cloud px-3.5 py-3">
                    <input type="checkbox" checked={settingsForm.pinRequired} onChange={(e) => setSettingsForm({ ...settingsForm, pinRequired: e.target.checked })} className="mt-0.5 accent-[#6c59c5]" />
                    <span><span className="block text-xs font-semibold">Proteger el evento con PIN</span><span className="mt-0.5 block text-[11px] leading-4 text-muted">Al desactivarlo, los invitados ya no necesitarán PIN.</span></span>
                  </label>
                  {settingsForm.pinRequired && (
                    <label className="field-label block">PIN nuevo <span className="font-normal text-muted">{event.pin_required ? "(opcional)" : ""}</span>
                      <input type="password" autoComplete="new-password" minLength={4} maxLength={12} required={!event.pin_required} value={settingsForm.pin} onChange={(e) => setSettingsForm({ ...settingsForm, pin: e.target.value })} placeholder={event.pin_required ? "En blanco para conservarlo" : "Entre 4 y 12 caracteres"} className="input-field mt-1.5" />
                    </label>
                  )}
                  <p className="flex items-start gap-2 rounded-xl bg-cloud p-3 text-[10px] leading-4 text-muted"><CircleHelp size={13} className="mt-0.5 shrink-0" /> El enlace corto y el QR no cambian. Los ajustes se guardan sin borrar los pedidos existentes.</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setSettingsForm(settingsFormFor(event)); setEditingSettings(false); setError(""); }} className="button-subtle flex-1">Cancelar</button>
                    <button disabled={savingSettings} className="button-primary flex-1">{savingSettings ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}{savingSettings ? "Guardando..." : "Guardar"}</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="divide-y divide-line">
                    <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Modo de pedidos</span><span className="font-medium">{event.approval_mode ? "Con aprobación" : "Cola directa"}</span></div>
                    <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Límite por persona</span><span className="font-medium">{event.request_limit} canciones</span></div>
                    <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Fecha del evento</span><span className="font-medium">{event.starts_at ? new Date(event.starts_at).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) : "Sin fecha"}</span></div>
                    <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Protección PIN</span><span className="flex items-center gap-1 font-medium">{event.pin_required ? <><LockKeyhole size={13} /> Activada</> : "Desactivada"}</span></div>
                  </div>
                  <button onClick={() => { setSettingsForm(settingsFormFor(event)); setEditingSettings(true); setError(""); }} className="button-subtle mt-3 w-full"><Settings2 size={14} /> Editar ajustes</button>
                </>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs"><span className="text-muted">Estado de pedidos</span><button onClick={() => void togglePause()} className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${event.is_paused ? "bg-[#fff0ee] text-[#a14337]" : "bg-[#e7f2d5] text-[#486321]"}`}>{event.is_paused ? "En pausa" : "Abiertos"}</button></div>
            </section>
            <div className="rounded-2xl bg-[#e9e5ff] p-4 text-xs text-[#53458c]"><div className="flex items-center gap-2 font-semibold"><Sparkles size={15} /> Pista en vivo</div><p className="mt-1.5 leading-5">Alguien que escanee tu QR podrá pedir y votar. La cola se actualiza al instante en todas las pantallas.</p></div>
          </aside>
        </div>
        <footer className="flex items-center justify-between py-6 text-[10px] text-muted"><Brand /><span>By Jorge Quintero</span><span>RequestLive · Panel del anfitrión</span></footer>
      </div>
    </main>
  );
}
