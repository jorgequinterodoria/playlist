"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownWideNarrow, ArrowLeft, ArrowUpRight, Check, CheckCheck, CircleHelp, Clock3,
  Copy, Disc3, Headphones, LoaderCircle, LockKeyhole, LogIn, Music2, Pause, Play,
  Radio, Search, Settings2, ShieldCheck, Sparkles, Trash2, X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { QrCard } from "@/components/qr-card";
import { RequestStatusPill } from "@/components/request-status";
import { getDeviceId } from "@/lib/client/device";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { EventRecord, EventResponse, RequestStatus, SongRequest } from "@/lib/types";

type DashboardPayload = EventResponse & { hostKey?: string; error?: string };
const HOST_SLUG_KEY = "requestlive-host-slug";
const HOST_TOKEN_KEY = "requestlive-host-key";

function sortedQueue(items: SongRequest[]) {
  return [...items].sort((a, b) => {
    const stateRank: Record<RequestStatus, number> = { playing: 0, pending: 1, approved: 2, played: 3, rejected: 4 };
    return stateRank[a.status] - stateRank[b.status] || b.vote_count - a.vote_count || a.created_at.localeCompare(b.created_at);
  });
}

export function Dashboard() {
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [hostKey, setHostKey] = useState("");
  const [screen, setScreen] = useState<"create" | "access">("create");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus>("all");
  const [onlineCount, setOnlineCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [showNewHostKey, setShowNewHostKey] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", startsAt: "", pin: "", requestLimit: "3", approvalMode: true });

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
      const payload = (await response.json()) as DashboardPayload;
      if (!response.ok) throw new Error(payload.error ?? "No se pudo abrir el evento.");
      setEvent(payload.event);
      setRequests(payload.requests);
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

  useEffect(() => {
    const slug = window.sessionStorage.getItem(HOST_SLUG_KEY);
    const key = window.sessionStorage.getItem(HOST_TOKEN_KEY);
    const timer = window.setTimeout(() => {
      if (slug && key) void loadEvent(slug, key);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadEvent]);

  useEffect(() => {
    if (!event) return;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`event:${event.id}`, { config: { presence: { key: `host:${getDeviceId()}` } } })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "song_requests",
        filter: `event_id=eq.${event.id}`,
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
        filter: `id=eq.${event.id}`,
      }, (payload) => {
        const row = payload.new as Partial<EventRecord>;
        if (typeof row.is_paused === "boolean") {
          setEvent((current) => current ? { ...current, is_paused: row.is_paused! } : current);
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
  }, [event]);

  const filteredRequests = useMemo(() => sortedQueue(requests).filter((item) => {
    const search = `${item.title} ${item.artist} ${item.requester}`.toLocaleLowerCase();
    return (statusFilter === "all" || item.status === statusFilter) && search.includes(query.toLocaleLowerCase().trim());
  }), [requests, statusFilter, query]);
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
      const payload = (await response.json()) as DashboardPayload;
      if (!response.ok || !payload.event || !payload.hostKey) {
        throw new Error(payload.error ?? "No se pudo crear el evento.");
      }
      await loadEvent(payload.event.slug, payload.hostKey);
      setShowNewHostKey(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear el evento.");
    } finally {
      setCreating(false);
    }
  }

  async function mutateRequest(songRequest: SongRequest, status: RequestStatus) {
    const previous = requests;
    setRequests((current) => current.map((item) => item.id === songRequest.id ? { ...item, status } : item));
    try {
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event!.slug)}/requests/${songRequest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = (await response.json()) as { request?: SongRequest; error?: string };
      if (!response.ok || !payload.request) throw new Error(payload.error ?? "No se pudo actualizar la canción.");
      setRequests((current) => current.map((item) => item.id === songRequest.id ? payload.request! : item));
    } catch (cause) {
      setRequests(previous);
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar la canción.");
    }
  }

  async function togglePause() {
    if (!event) return;
    const nextPaused = !event.is_paused;
    setEvent({ ...event, is_paused: nextPaused });
    try {
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause", isPaused: nextPaused }),
      });
      const payload = (await response.json()) as { error?: string; isPaused?: boolean };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo pausar el evento.");
    } catch (cause) {
      setEvent({ ...event, is_paused: !nextPaused });
      setError(cause instanceof Error ? cause.message : "No se pudo pausar el evento.");
    }
  }

  async function clearHistory() {
    if (!event || !window.confirm("¿Eliminar del evento todo el historial reproducido y rechazado?")) return;
    try {
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event.slug)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear-history" }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo limpiar el historial.");
      setRequests((current) => current.filter((item) => item.status !== "played" && item.status !== "rejected"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo limpiar el historial.");
    }
  }

  async function deleteRequest(songRequest: SongRequest) {
    try {
      const response = await authorizedFetch(`/api/events/${encodeURIComponent(event!.slug)}/requests/${songRequest.id}`, { method: "DELETE" });
      const payload = (await response.json()) as { error?: string };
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
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-cloud"><LoaderCircle className="animate-spin text-violet" /></main>;
  }

  if (!event) {
    return (
      <main className="min-h-screen bg-cloud px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <nav className="flex items-center justify-between"><Link href="/"><Brand /></Link><Link href="/" className="button-quiet"><ArrowLeft size={16} /> Inicio</Link></nav>
          <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-[1.05fr_.95fr] md:items-center md:gap-12">
            <section>
              <span className="inline-flex items-center gap-2 rounded-full bg-lime/50 px-3 py-1.5 text-xs font-medium text-ink"><Radio size={14} /> Tu evento, tu ritmo</span>
              <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">Que la próxima canción sea <span className="text-violet">de todos.</span></h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted">Crea una página para tu evento y deja que tus invitados envíen canciones desde cualquier teléfono.</p>
              <div className="mt-7 flex flex-wrap gap-4 text-xs text-muted"><span className="flex items-center gap-2"><ShieldCheck size={16} className="text-violet" /> Tus controles son privados</span><span className="flex items-center gap-2"><Sparkles size={16} className="text-violet" /> Cola en tiempo real</span></div>
            </section>
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
              <div className="mb-5 flex gap-2 rounded-xl bg-cloud p-1">
                <button onClick={() => { setScreen("create"); setError(""); }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${screen === "create" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Crear evento</button>
                <button onClick={() => { setScreen("access"); setError(""); }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${screen === "access" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Ya tengo uno</button>
              </div>
              {screen === "create" ? (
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
                  {error && <p role="alert" className="rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
                  <button disabled={creating} className="button-primary w-full py-3">{creating ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />} {creating ? "Creando..." : "Crear mi evento"}</button>
                  <p className="text-center text-[10px] text-muted">Al crear recibes una llave privada. Guárdala para volver al panel.</p>
                </form>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); void loadEvent((e.currentTarget.elements.namedItem("slug") as HTMLInputElement).value.trim(), (e.currentTarget.elements.namedItem("key") as HTMLInputElement).value.trim()); }} className="space-y-3.5">
                  <div><p className="text-lg font-semibold">Recupera tu panel</p><p className="mt-1 text-xs text-muted">Usa el enlace y la llave privada que se mostraron al crear el evento.</p></div>
                  <label className="field-label block">Enlace corto
                    <input name="slug" required placeholder="boda-ana-luis" className="input-field mt-1.5" />
                  </label>
                  <label className="field-label block">Llave de anfitrión
                    <input name="key" required type="password" autoComplete="off" placeholder="Pega tu llave privada" className="input-field mt-1.5" />
                  </label>
                  {error && <p role="alert" className="rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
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
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><Link href="/" aria-label="Inicio"><Brand /></Link><span className="hidden h-6 w-px bg-line sm:block" /><span className="hidden text-xs text-muted sm:block">Panel del anfitrión</span></div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-lime/30 px-2.5 py-1.5 text-[10px] font-medium text-ink sm:px-3 sm:text-xs"><span className={`live-dot ${connected ? "" : "opacity-40"}`} /> {connected ? "En vivo" : "Conectando"}</span>
            <button onClick={() => void copyGuestLink()} className="button-subtle hidden sm:flex"><Copy size={15} /> Copiar enlace</button>
            <button onClick={signOut} className="button-quiet px-2.5 text-xs" title="Salir del evento"><LockKeyhole size={15} /><span className="hidden sm:inline">Salir</span></button>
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
        {error && <div role="alert" className="mb-4 flex items-center justify-between rounded-xl border border-[#f0caca] bg-[#fff3f1] px-4 py-3 text-sm text-[#a14337]">{error}<button onClick={() => setError("")}><X size={16} /></button></div>}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-lime"><Disc3 size={19} className="animate-[spin_8s_linear_infinite]" /></span>
                <div className="min-w-0 flex-1"><p className="text-[9px] uppercase tracking-[.16em] text-white/50">Sonando ahora</p><p className="truncate text-sm font-medium">{playingRequest.title} <span className="font-normal text-white/60">· {playingRequest.artist}</span></p></div>
                <button onClick={() => void mutateRequest(playingRequest, "played")} className="button-on-dark"><Check size={14} /> Terminó</button>
              </section>
            )}
            <section className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
              <div className="border-b border-line p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div><h2 className="text-lg font-semibold">Cola de canciones</h2><p className="mt-0.5 text-xs text-muted">Ordenada por votos y prioridad de reproducción</p></div>
                  <button onClick={() => void clearHistory()} className="button-quiet shrink-0 text-xs"><Trash2 size={14} /><span className="hidden sm:inline">Limpiar historial</span><span className="sm:hidden">Limpiar</span></button>
                </div>
                <label className="relative mt-4 block">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar canción, artista o persona..." className="input-field h-10 pl-9" />
                </label>
                <div className="hide-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
                  {activeFilters.map((filter) => (
                    <button key={filter} onClick={() => setStatusFilter(filter)} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${statusFilter === filter ? "bg-ink text-white" : "bg-cloud text-muted hover:bg-line/60"}`}>{filterLabels[filter]}{filter === "pending" && pendingCount > 0 && <span className="ml-1.5 rounded-full bg-lime px-1.5 py-0.5 text-[9px] text-ink">{pendingCount}</span>}</button>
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
                        {item.status === "pending" && <button title="Aprobar pedido" onClick={() => void mutateRequest(item, "approved")} className="action-icon bg-[#e7f2d5] text-[#486321] hover:bg-[#d8eabd]"><CheckCheck size={16} /></button>}
                        {(item.status === "pending" || item.status === "approved") && <button title="Reproducir ahora" onClick={() => void mutateRequest(item, "playing")} className="action-icon bg-ink text-white hover:bg-violet"><Play size={15} fill="currentColor" /></button>}
                        {item.status === "playing" && <button title="Marcar como reproducida" onClick={() => void mutateRequest(item, "played")} className="action-icon bg-cloud text-ink hover:bg-line"><Check size={16} /></button>}
                        {item.status !== "rejected" && item.status !== "played" && <button title="Rechazar / ocultar" onClick={() => void mutateRequest(item, "rejected")} className="action-icon bg-[#fff0ee] text-[#a14337] hover:bg-[#ffe0da]"><X size={16} /></button>}
                        {(item.status === "played" || item.status === "rejected") && <button title="Eliminar del historial" onClick={() => void deleteRequest(item)} className="action-icon bg-cloud text-muted hover:text-[#a14337]"><Trash2 size={15} /></button>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
          <aside className="space-y-5">
            <QrCard url={eventUrl} />
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card">
              <div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">AJUSTES</p><h2 className="mt-1 font-semibold">Tu evento</h2></div><Settings2 size={17} className="text-muted" /></div>
              <div className="divide-y divide-line">
                <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Modo de pedidos</span><span className="font-medium">{event.approval_mode ? "Con aprobación" : "Cola directa"}</span></div>
                <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Límite por persona</span><span className="font-medium">{event.request_limit} canciones</span></div>
                <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Protección PIN</span><span className="flex items-center gap-1 font-medium">{event.pin_required ? <><LockKeyhole size={13} /> Activada</> : "Desactivada"}</span></div>
                <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Estado de pedidos</span><button onClick={() => void togglePause()} className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${event.is_paused ? "bg-[#fff0ee] text-[#a14337]" : "bg-[#e7f2d5] text-[#486321]"}`}>{event.is_paused ? "En pausa" : "Abiertos"}</button></div>
              </div>
              <p className="mt-2 flex items-start gap-2 rounded-xl bg-cloud p-3 text-[10px] leading-4 text-muted"><CircleHelp size={13} className="mt-0.5 shrink-0" /> Para editar el PIN o la fecha, crea un evento nuevo. Los pedidos seguirán aquí hasta que limpies el historial.</p>
            </section>
            <div className="rounded-2xl bg-[#e9e5ff] p-4 text-xs text-[#53458c]"><div className="flex items-center gap-2 font-semibold"><Sparkles size={15} /> Pista en vivo</div><p className="mt-1.5 leading-5">Alguien que escanee tu QR podrá pedir y votar. La cola se actualiza al instante en todas las pantallas.</p></div>
          </aside>
        </div>
        <footer className="flex items-center justify-between py-6 text-[10px] text-muted"><Brand /><span>RequestLive · Panel del anfitrión</span></footer>
      </div>
    </main>
  );
}
