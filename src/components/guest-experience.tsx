"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUp, Check, ChevronRight, Headphones, LoaderCircle, Music2, Search, Send, Sparkles, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { RequestStatusPill } from "@/components/request-status";
import { createClientId, getDeviceId, rememberVote, useVotedRequestIds } from "@/lib/client/device";
import { readJson } from "@/lib/client/http";
import { orderGuestRequests } from "@/lib/queue";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { EventRecord, SongRequest } from "@/lib/types";

type Track = { id: number; title: string; artist: string; album: string; artwork: string };

export function GuestExperience({
  slug,
  initialEvent,
  initialRequests,
}: {
  slug: string;
  initialEvent: EventRecord;
  initialRequests: SongRequest[];
}) {
  const [event, setEvent] = useState<EventRecord>(initialEvent);
  const [requests, setRequests] = useState<SongRequest[]>(initialRequests);
  const [deviceId] = useState(() => typeof window === "undefined" ? "" : getDeviceId());
  const votedIds = useVotedRequestIds();
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchedTerm, setSearchedTerm] = useState("");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [note, setNote] = useState("");
  const [requester, setRequester] = useState("");
  const [pin, setPin] = useState("");
  const [sending, setSending] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [showManual, setShowManual] = useState(false);

  const eventId = event.id;
  useEffect(() => {
    if (!eventId || !deviceId) return;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`event:${eventId}`, { config: { presence: { key: deviceId } } })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "song_requests",
        filter: `event_id=eq.${eventId}`,
      }, (payload) => {
        if (payload.eventType === "DELETE") {
          setRequests((current) => current.filter((item) => item.id !== (payload.old as { id: string }).id));
          return;
        }
        const row = payload.new as SongRequest;
        setRequests((current) => {
          if (row.status === "pending" || row.status === "rejected") {
            return current.filter((item) => item.id !== row.id);
          }
          const exists = current.some((item) => item.id === row.id);
          return exists ? current.map((item) => item.id === row.id ? row : item) : [row, ...current];
        });
      })
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "events",
        filter: `id=eq.${eventId}`,
      }, (payload) => {
        const row = payload.new as Partial<EventRecord>;
        if (typeof row.is_paused === "boolean") {
          setEvent((current) => ({ ...current, is_paused: row.is_paused! }));
        }
      })
      .on("presence", { event: "sync" }, () => {
        setOnlineCount(Object.keys(channel.presenceState()).length);
      })
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") {
          void channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      setConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [eventId, deviceId]);

  const searchTerm = query.trim();
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      const clearTimer = window.setTimeout(() => {
        setTracks([]);
        setSearching(false);
        setSearchError("");
        setSearchedTerm("");
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const payload = await readJson<{ tracks?: Track[] }>(response, "No se pudo buscar.");
        if (!response.ok) throw new Error(payload.error ?? "No se pudo buscar.");
        setTracks(payload.tracks ?? []);
        setSearchedTerm(term);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setTracks([]);
          setSearchedTerm(term);
          setSearchError(cause instanceof Error ? cause.message : "No se pudo buscar.");
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const orderedRequests = useMemo(() => orderGuestRequests(requests), [requests]);
  const activeRequests = orderedRequests.filter((item) => item.status === "pending" || item.status === "approved" || item.status === "playing");
  const showSearchResults = searchTerm.length >= 2 && searchedTerm === searchTerm && tracks.length > 0;
  const showNoResults = searchTerm.length >= 2 && !searching && searchedTerm === searchTerm && tracks.length === 0 && !searchError;

  function chooseTrack(track: Track) {
    setTitle(track.title);
    setArtist(track.artist);
    setQuery("");
    setTracks([]);
    setSearchedTerm("");
    setSearchError("");
    setShowManual(true);
    setError("");
    window.setTimeout(() => document.getElementById("request-title")?.focus(), 0);
  }

  async function submitRequest(eventForm: React.FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    if (!title.trim() || sending) return;
    setSending(true);
    setError("");
    setNotice("");
    const temporaryId = `temp-${createClientId()}`;
    const optimistic: SongRequest = {
      id: temporaryId,
      event_id: event.id,
      title: title.trim(),
      artist: artist.trim(),
      note: note.trim(),
      requester: requester.trim() || "Invitado",
      status: event.approval_mode ? "pending" : "approved",
      vote_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setRequests((current) => [optimistic, ...current]);
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(slug)}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: optimistic.title, artist: optimistic.artist, note: optimistic.note, requester: optimistic.requester, pin }),
      });
      const payload = await readJson<{ request?: SongRequest }>(response, "No se pudo enviar el pedido.");
      if (!response.ok || !payload.request) throw new Error(payload.error ?? "No se pudo enviar el pedido.");
      const createdRequest = payload.request;
      setRequests((current) => {
        const withoutTemporary = current.filter((item) => item.id !== temporaryId);
        if (createdRequest.status === "pending") return withoutTemporary;
        return [createdRequest, ...withoutTemporary.filter((item) => item.id !== createdRequest.id)];
      });
      if (createdRequest.status === "pending") {
        setNotice("Pedido enviado. El DJ lo revisará antes de añadirlo a la cola.");
      }
      setTitle("");
      setArtist("");
      setNote("");
      setPin("");
      setQuery("");
      setTracks([]);
      setSearchedTerm("");
      setShowManual(false);
    } catch (cause) {
      setRequests((current) => current.filter((item) => item.id !== temporaryId));
      setError(cause instanceof Error ? cause.message : "No se pudo enviar el pedido.");
    } finally {
      setSending(false);
    }
  }

  async function vote(songRequest: SongRequest) {
    if (votedIds.has(songRequest.id) || votingId || songRequest.id.startsWith("temp-")) return;
    setVotingId(songRequest.id);
    setError("");
    setRequests((current) => current.map((item) => item.id === songRequest.id ? { ...item, vote_count: item.vote_count + 1 } : item));
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(slug)}/requests/${songRequest.id}/vote`, {
        method: "POST",
      });
      const payload = await readJson<{ ok?: boolean }>(response, "No se pudo guardar el voto.");
      if (!response.ok) {
        if (response.status === 409) rememberVote(songRequest.id);
        throw new Error(payload.error ?? "No se pudo guardar el voto.");
      }
      rememberVote(songRequest.id);
    } catch (cause) {
      setRequests((current) => current.map((item) => item.id === songRequest.id ? { ...item, vote_count: Math.max(0, item.vote_count - 1) } : item));
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el voto.");
    } finally {
      setVotingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-cloud pb-10">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-cloud/90 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link href="/" aria-label="Volver al inicio" className="grid size-9 place-items-center rounded-xl text-muted hover:bg-white"><ArrowLeft size={18} aria-hidden="true" /></Link>
          <Brand />
          <span role="status" className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-muted">
            <span className={`live-dot ${connected ? "" : "opacity-40"}`} aria-hidden="true" />
            {connected ? "En vivo" : "Conectando"}
          </span>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-4">
        <section className="guest-event-hero mt-5 overflow-hidden rounded-[1.75rem] px-5 py-6 text-white shadow-card sm:px-7">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-lime">ESTÁS EN LA LISTA</p>
            <h1 className="mt-2 max-w-md break-words text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{event.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/70">
              <span className="flex items-center gap-1.5"><span className={`live-dot ${connected ? "" : "opacity-40"}`} aria-hidden="true" /> {onlineCount > 0 ? `${onlineCount} conectados` : "Pide una canción"}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span aria-live="polite">{activeRequests.length} en la cola</span>
            </div>
          </div>
        </section>

        {event.is_paused ? (
          <div role="status" className="mt-5 flex items-center gap-3 rounded-2xl border border-[#f2ddb5] bg-[#fff8e9] p-4 text-sm text-[#6d4b16]">
            <Headphones size={18} aria-hidden="true" /><p>El anfitrión pausó los pedidos por un momento. La lista sigue en vivo.</p>
          </div>
        ) : (
          <section className="mt-5 rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <div><p className="eyebrow">PIDE TU CANCIÓN</p><h2 className="mt-1 text-lg font-semibold">¿Qué te gustaría escuchar?</h2></div>
              <span className="grid size-9 place-items-center rounded-xl bg-violet/10 text-violet" aria-hidden="true"><Music2 size={18} /></span>
            </div>
            <label className="relative block">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input value={query} onChange={(eventInput) => setQuery(eventInput.target.value)} placeholder="Busca una canción o artista..." className="input-field input-search h-12" aria-label="Buscar canciones" />
              {searching && query.trim().length >= 2 && <LoaderCircle size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-violet" aria-hidden="true" />}
              {query && !(searching && query.trim().length >= 2) && <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted"><X size={16} aria-hidden="true" /></button>}
            </label>
            {searchError && <p role="alert" className="mt-2 rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{searchError}</p>}
            {showSearchResults && (
              <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-white" aria-label="Resultados de búsqueda">
                {tracks.map((track) => (
                  <button key={track.id} type="button" onClick={() => chooseTrack(track)} className="flex w-full items-center gap-3 border-b border-line/70 px-3 py-2.5 text-left last:border-0 hover:bg-cloud">
                    {track.artwork ? <Image src={track.artwork} alt="" width={40} height={40} loading="lazy" decoding="async" unoptimized className="size-10 rounded-xl object-cover" /> : <span className="grid size-10 place-items-center rounded-xl bg-violet/10 text-violet" aria-hidden="true"><Music2 size={17} /></span>}
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{track.title}</span><span className="mt-0.5 block truncate text-xs text-muted">{track.artist}{track.album ? ` · ${track.album}` : ""}</span></span>
                    <ChevronRight size={17} className="text-muted" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            {showNoResults && <p role="status" className="mt-2 rounded-xl bg-cloud px-3 py-2 text-xs text-muted">No encontramos canciones para “{searchTerm}”. Prueba con otro título o escríbela manualmente.</p>}
            <button type="button" onClick={() => setShowManual((current) => !current)} aria-expanded={showManual} aria-controls="manual-request-form" className="mt-3 flex items-center gap-1.5 text-xs font-medium text-violet hover:text-ink">
              <Sparkles size={14} aria-hidden="true" /> {showManual ? "Cerrar formulario" : "Escribir canción manualmente"} <ChevronRight size={13} className={showManual ? "rotate-90" : ""} aria-hidden="true" />
            </button>
            {showManual && (
              <form id="manual-request-form" onSubmit={submitRequest} className="mt-4 space-y-3 border-t border-line pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="field-label">Canción *
                    <input id="request-title" required maxLength={120} value={title} onChange={(eventInput) => setTitle(eventInput.target.value)} placeholder="Título de la canción" className="input-field mt-1.5" />
                  </label>
                  <label className="field-label">Artista
                    <input maxLength={120} value={artist} onChange={(eventInput) => setArtist(eventInput.target.value)} placeholder="Nombre del artista" className="input-field mt-1.5" />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="field-label">Tu nombre <span className="font-normal text-muted">(opcional)</span>
                    <input maxLength={40} value={requester} onChange={(eventInput) => setRequester(eventInput.target.value)} placeholder="¿Quién la pide?" className="input-field mt-1.5" />
                  </label>
                  {event.pin_required && <label className="field-label">PIN del evento *
                    <input required minLength={4} maxLength={12} value={pin} onChange={(eventInput) => setPin(eventInput.target.value)} placeholder="PIN de acceso" className="input-field mt-1.5" />
                  </label>}
                </div>
                <label className="field-label block">Nota para el DJ <span className="font-normal text-muted">(opcional)</span>
                  <input maxLength={240} value={note} onChange={(eventInput) => setNote(eventInput.target.value)} placeholder="Una dedicatoria o mensaje..." className="input-field mt-1.5" />
                </label>
                <button disabled={sending || !title.trim()} className="button-primary w-full py-3">{sending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} {sending ? "Enviando..." : "Enviar pedido"}</button>
              </form>
            )}
            {!showManual && <p className="mt-3 text-center text-[11px] text-muted">Máximo {event.request_limit} pedidos por persona</p>}
          </section>
        )}

        {notice && <div role="status" aria-live="polite" className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-[#cfe0a8] bg-[#f4f9e6] px-4 py-3 text-sm text-[#3f541e]">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso"><X size={16} aria-hidden="true" /></button></div>}
        {error && <div role="alert" aria-live="assertive" className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-[#f0caca] bg-[#fff3f1] px-4 py-3 text-sm text-[#8c352a]">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar error"><X size={16} aria-hidden="true" /></button></div>}

        <section className="mt-7">
          <div className="mb-3 flex items-end justify-between px-1">
            <div><p className="eyebrow">LA COLA EN VIVO</p><h2 className="mt-1 text-xl font-semibold">Lo que viene</h2></div>
            <span className="text-xs text-muted" aria-live="polite">{activeRequests.length} {activeRequests.length === 1 ? "pedido" : "pedidos"}</span>
          </div>
          {orderedRequests.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line bg-white/70 px-5 py-10 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-violet/10 text-violet" aria-hidden="true"><Music2 size={20} /></span>
              <p className="mt-3 font-medium">La pista está esperando</p><p className="mt-1 text-sm text-muted">¡Sé el primero en pedir una canción!</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {orderedRequests.map((item, index) => {
                const isVoted = votedIds.has(item.id);
                return (
                  <article key={item.id} className={`flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm sm:gap-4 sm:p-4 ${item.status === "playing" ? "border-violet/30 ring-1 ring-violet/10" : "border-line/80"}`}>
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-xs font-semibold ${item.status === "playing" ? "bg-violet text-white" : index % 3 === 0 ? "bg-[#f5dfc2]" : index % 3 === 1 ? "bg-[#dcd9ff]" : "bg-[#e2edc8]"}`}>
                      {item.status === "playing" ? <Headphones size={17} aria-hidden="true" /> : String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{item.title}</p>{item.status === "playing" && <RequestStatusPill status={item.status} />}</div>
                      <p className="mt-0.5 truncate text-xs text-muted">{item.artist || "Artista desconocido"} <span className="px-1 text-line" aria-hidden="true">·</span> {item.requester}</p>
                      {item.note && <p className="mt-1 truncate text-[11px] italic text-muted">“{item.note}”</p>}
                      {item.status !== "playing" && <div className="mt-1.5"><RequestStatusPill status={item.status} /></div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void vote(item)}
                      disabled={isVoted || votingId === item.id || item.status === "played"}
                      aria-label={isVoted ? `Ya votaste por ${item.title}` : `Votar por ${item.title}`}
                      className={`flex min-w-12 flex-col items-center justify-center rounded-xl px-2 py-1.5 transition ${isVoted ? "bg-violet/10 text-violet" : "bg-cloud text-muted hover:bg-violet/10 hover:text-violet disabled:opacity-40"}`}
                    >
                      {isVoted ? <Check size={16} aria-hidden="true" /> : <ArrowUp size={17} aria-hidden="true" />}
                      <span className="mt-0.5 text-[10px] font-semibold">{item.vote_count}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <footer className="flex items-center justify-center gap-2 py-8 text-[11px] text-muted"><Brand /><span>By Jorge Quintero</span> <span className="text-line" aria-hidden="true">·</span> Hecho para bailar.</footer>
      </div>
    </main>
  );
}
