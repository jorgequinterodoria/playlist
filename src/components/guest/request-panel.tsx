"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronRight, Headphones, LoaderCircle, Music2, Pause, Play, Search, Send, Sparkles, X } from "lucide-react";
import { ExplicitBadge } from "@/components/explicit-badge";
import { readJson } from "@/lib/client/http";
import type { SearchTrack } from "@/lib/itunes";
import type { EventRecord, RequestStatus } from "@/lib/types";

export type RequestFormInput = {
  title: string;
  artist: string;
  note: string;
  requester: string;
  pin: string;
  isExplicit: boolean;
};

export type RequestSubmitResult = {
  ok: boolean;
  status?: RequestStatus;
};

type RequestPanelProps = {
  event: EventRecord;
  paused: boolean;
  onSubmit: (input: RequestFormInput) => Promise<RequestSubmitResult>;
};

type TrackResultsProps = {
  tracks: SearchTrack[];
  onChoose: (track: SearchTrack) => void;
};

function TrackResults({ tracks, onChoose }: TrackResultsProps) {
  const [playingTrackId, setPlayingTrackId] = useState<number | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackAttempt = useRef(0);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      playbackAttempt.current += 1;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    };
  }, []);

  async function togglePreview(track: SearchTrack) {
    const audio = audioRef.current;
    if (!audio || !track.preview) return;
    if (playingTrackId === track.id) {
      audio.pause();
      setPlayingTrackId(null);
      setLoadingTrackId(null);
      return;
    }
    if (loadingTrackId === track.id) {
      playbackAttempt.current += 1;
      audio.pause();
      setLoadingTrackId(null);
      return;
    }

    const attempt = playbackAttempt.current + 1;
    playbackAttempt.current = attempt;
    audio.pause();
    if (audio.dataset.trackId === String(track.id) && audio.getAttribute("src") === track.preview) {
      audio.currentTime = 0;
    } else {
      audio.dataset.trackId = String(track.id);
      audio.src = track.preview;
    }
    setPlayingTrackId(null);
    setLoadingTrackId(track.id);
    setPreviewError("");
    try {
      await audio.play();
    } catch (cause) {
      if (playbackAttempt.current !== attempt) return;
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setLoadingTrackId(null);
      setPlayingTrackId(null);
      setPreviewError("No se pudo reproducir la vista previa. Intenta con otra canción.");
    }
  }

  function handleAudioPlaying() {
    const audio = audioRef.current;
    const trackId = audio?.dataset.trackId ? Number(audio.dataset.trackId) : Number.NaN;
    if (Number.isNaN(trackId)) return;
    setPlayingTrackId(trackId);
    setLoadingTrackId(null);
    setPreviewError("");
  }

  function handleAudioEnded() {
    setPlayingTrackId(null);
    setLoadingTrackId(null);
  }

  function handleAudioError() {
    const audio = audioRef.current;
    if (!audio?.getAttribute("src") || !audio.dataset.trackId) return;
    playbackAttempt.current += 1;
    setPlayingTrackId(null);
    setLoadingTrackId(null);
    setPreviewError("No se pudo reproducir la vista previa. Intenta con otra canción.");
  }

  const playingTrack = tracks.find((track) => track.id === playingTrackId) ?? null;

  return (
    <>
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={handleAudioPlaying}
        onEnded={handleAudioEnded}
        onError={handleAudioError}
        className="hidden"
      />
      {previewError && <p role="alert" className="mt-2 rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{previewError}</p>}
      <span className="sr-only" role="status" aria-live="polite">
        {playingTrack ? `Reproduciendo vista previa de ${playingTrack.title}` : ""}
      </span>
      <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-white" role="list" aria-label="Resultados de búsqueda">
        {tracks.map((track) => {
          const isPlaying = playingTrackId === track.id;
          const isLoading = loadingTrackId === track.id;
          return (
            <div key={track.id} role="listitem" className="flex items-center border-b border-line/70 last:border-0">
              <button
                type="button"
                onClick={() => onChoose(track)}
                aria-label={`Elegir ${track.title} de ${track.artist}`}
                className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left hover:bg-cloud"
              >
                {track.artwork
                  ? <Image src={track.artwork} alt="" width={40} height={40} loading="lazy" decoding="async" unoptimized className="size-10 rounded-xl object-cover" />
                  : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet/10 text-violet" aria-hidden="true"><Music2 size={17} /></span>}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{track.title}</span>
                    {track.explicit && <ExplicitBadge />}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{track.artist}{track.album ? ` · ${track.album}` : ""}</span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden="true" />
              </button>
              {track.preview && (
                <button
                  type="button"
                  onClick={() => void togglePreview(track)}
                  aria-label={isPlaying ? `Pausar vista previa de ${track.title}` : `Reproducir vista previa de ${track.title}`}
                  aria-busy={isLoading}
                  title={isPlaying ? "Pausar vista previa" : "Escuchar vista previa"}
                  className="mr-2 grid size-9 shrink-0 place-items-center rounded-xl bg-cloud text-ink transition hover:bg-violet/10 hover:text-violet disabled:opacity-40"
                >
                  {isLoading
                    ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                    : isPlaying
                      ? <Pause size={15} fill="currentColor" aria-hidden="true" />
                      : <Play size={15} fill="currentColor" aria-hidden="true" />}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function RequestPanel({ event, paused, onSubmit }: RequestPanelProps) {
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState<SearchTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchedTerm, setSearchedTerm] = useState("");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [isExplicit, setIsExplicit] = useState(false);
  const [note, setNote] = useState("");
  const [requester, setRequester] = useState("");
  const [pin, setPin] = useState("");
  const [sending, setSending] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [previewSession, setPreviewSession] = useState(0);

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
        const payload = await readJson<{ tracks?: SearchTrack[] }>(response, "No se pudo buscar.");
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

  const searchTerm = query.trim();
  const showSearchResults = searchTerm.length >= 2 && searchedTerm === searchTerm && tracks.length > 0;
  const showNoResults = searchTerm.length >= 2 && !searching && searchedTerm === searchTerm && tracks.length === 0 && !searchError;

  function chooseTrack(track: SearchTrack) {
    setTitle(track.title);
    setArtist(track.artist);
    setIsExplicit(track.explicit);
    setQuery("");
    setTracks([]);
    setSearchedTerm("");
    setSearchError("");
    setShowManual(true);
    window.setTimeout(() => document.getElementById("request-title")?.focus(), 0);
  }

  function toggleManualForm() {
    setPreviewSession((current) => current + 1);
    setShowManual((current) => !current);
  }

  async function submitRequest(eventForm: React.FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    if (!title.trim() || sending) return;
    setSending(true);
    const result = await onSubmit({ title, artist, note, requester, pin, isExplicit });
    setSending(false);
    if (!result.ok) return;
    setTitle("");
    setArtist("");
    setIsExplicit(false);
    setNote("");
    setPin("");
    setQuery("");
    setTracks([]);
    setSearchedTerm("");
    setSearchError("");
    setShowManual(false);
  }

  if (paused) {
    return (
      <div role="status" className="mt-5 flex items-center gap-3 rounded-2xl border border-[#f2ddb5] bg-[#fff8e9] p-4 text-sm text-[#6d4b16]">
        <Headphones size={18} aria-hidden="true" />
        <p>El anfitrión pausó los pedidos por un momento. La lista sigue en vivo.</p>
      </div>
    );
  }

  return (
    <section className="mt-5 rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="eyebrow">PIDE TU CANCIÓN</p>
          <h2 className="mt-1 text-lg font-semibold">¿Qué te gustaría escuchar?</h2>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-violet/10 text-violet" aria-hidden="true"><Music2 size={18} /></span>
      </div>
      <label className="relative block">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input value={query} onChange={(input) => setQuery(input.target.value)} placeholder="Busca una canción o artista..." className="input-field input-search h-12" aria-label="Buscar canciones" />
        {searching && query.trim().length >= 2 && <LoaderCircle size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-violet" aria-hidden="true" />}
        {query && !(searching && query.trim().length >= 2) && (
          <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted">
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </label>
      {searchError && <p role="alert" className="mt-2 rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{searchError}</p>}
      {showSearchResults && <TrackResults key={previewSession} tracks={tracks} onChoose={chooseTrack} />}
      {showNoResults && (
        <p role="status" className="mt-2 rounded-xl bg-cloud px-3 py-2 text-xs text-muted">
          No encontramos canciones para “{searchTerm}”. Prueba con otro título o escríbela manualmente.
        </p>
      )}
      <button type="button" onClick={toggleManualForm} aria-expanded={showManual} aria-controls="manual-request-form" className="mt-3 flex items-center gap-1.5 text-xs font-medium text-violet hover:text-ink">
        <Sparkles size={14} aria-hidden="true" /> {showManual ? "Cerrar formulario" : "Escribir canción manualmente"} <ChevronRight size={13} className={showManual ? "rotate-90" : ""} aria-hidden="true" />
      </button>
      {showManual && (
        <form id="manual-request-form" onSubmit={submitRequest} className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              <span className="flex items-center gap-1.5">Canción * {isExplicit && <ExplicitBadge />}</span>
              <input id="request-title" required maxLength={120} value={title} onChange={(input) => setTitle(input.target.value)} placeholder="Título de la canción" className="input-field mt-1.5" />
            </label>
            <label className="field-label">Artista
              <input maxLength={120} value={artist} onChange={(input) => setArtist(input.target.value)} placeholder="Nombre del artista" className="input-field mt-1.5" />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">Tu nombre <span className="font-normal text-muted">(opcional)</span>
              <input maxLength={40} value={requester} onChange={(input) => setRequester(input.target.value)} placeholder="¿Quién la pide?" className="input-field mt-1.5" />
            </label>
            {event.pin_required && (
              <label className="field-label">PIN del evento *
                <input required minLength={4} maxLength={12} value={pin} onChange={(input) => setPin(input.target.value)} placeholder="PIN de acceso" className="input-field mt-1.5" />
              </label>
            )}
          </div>
          <label className="field-label block">Nota para el DJ <span className="font-normal text-muted">(opcional)</span>
            <input maxLength={240} value={note} onChange={(input) => setNote(input.target.value)} placeholder="Una dedicatoria o mensaje..." className="input-field mt-1.5" />
          </label>
          <button disabled={sending || !title.trim()} className="button-primary w-full py-3">
            {sending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} {sending ? "Enviando..." : "Enviar pedido"}
          </button>
        </form>
      )}
      {!showManual && <p className="mt-3 text-center text-[11px] text-muted">Máximo {event.request_limit} pedidos por persona</p>}
    </section>
  );
}
