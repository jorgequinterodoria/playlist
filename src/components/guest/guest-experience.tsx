"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { NowPlayingCelebration } from "@/components/guest/now-playing-celebration";
import { GuestQueue } from "@/components/guest/queue";
import { RequestPanel, type RequestFormInput, type RequestSubmitResult } from "@/components/guest/request-panel";
import { useEventRealtime } from "@/components/use-event-realtime";
import { createClientId, getDeviceId, rememberVote, useVotedRequestIds } from "@/lib/client/device";
import { readJson } from "@/lib/client/http";
import { getMyRequestIds, rememberMyRequest } from "@/lib/client/my-requests";
import { findNewlyPlayingOwnRequest } from "@/lib/guest-celebration";
import { orderGuestRequests } from "@/lib/queue";
import type { EventRecord, RequestStatus, SongRequest } from "@/lib/types";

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
  const [votingId, setVotingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [celebration, setCelebration] = useState<SongRequest | null>(null);
  const myRequestIdsRef = useRef<Set<string>>(new Set());
  const previousStatusesRef = useRef<Map<string, RequestStatus> | null>(null);
  const celebratedIdsRef = useRef<Set<string>>(new Set());

  useEventRealtime({
    eventId: event.id,
    deviceId,
    setEvent,
    setRequests,
    setConnected,
    setOnlineCount,
  });

  useEffect(() => {
    myRequestIdsRef.current = getMyRequestIds(event.id);
  }, [event.id]);

  useEffect(() => {
    const previousStatuses = previousStatusesRef.current;
    const nextStatuses = new Map(requests.map((item) => [item.id, item.status] as const));
    previousStatusesRef.current = nextStatuses;
    if (!previousStatuses) return;
    const playingOwnRequest = findNewlyPlayingOwnRequest(
      requests,
      previousStatuses,
      myRequestIdsRef.current,
      celebratedIdsRef.current,
    );
    if (!playingOwnRequest) return;
    celebratedIdsRef.current.add(playingOwnRequest.id);
    setCelebration(playingOwnRequest);
  }, [requests]);

  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(() => setCelebration(null), 7000);
    return () => window.clearTimeout(timer);
  }, [celebration]);

  const orderedRequests = useMemo(() => orderGuestRequests(requests), [requests]);
  const activeRequests = orderedRequests.filter(
    (item) => item.status === "pending" || item.status === "approved" || item.status === "playing",
  );

  async function submitRequest(input: RequestFormInput): Promise<RequestSubmitResult> {
    setError("");
    setNotice("");
    const temporaryId = `temp-${createClientId()}`;
    const optimistic: SongRequest = {
      id: temporaryId,
      event_id: event.id,
      title: input.title.trim(),
      artist: input.artist.trim(),
      note: input.note.trim(),
      requester: input.requester.trim() || "Invitado",
      status: event.approval_mode ? "pending" : "approved",
      vote_count: 0,
      is_explicit: input.isExplicit,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setRequests((current) => [optimistic, ...current]);
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(slug)}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: optimistic.title,
          artist: optimistic.artist,
          note: optimistic.note,
          requester: optimistic.requester,
          isExplicit: optimistic.is_explicit,
          pin: input.pin,
        }),
      });
      const payload = await readJson<{ request?: SongRequest }>(response, "No se pudo enviar el pedido.");
      if (!response.ok || !payload.request) throw new Error(payload.error ?? "No se pudo enviar el pedido.");
      const createdRequest = payload.request;
      myRequestIdsRef.current = rememberMyRequest(event.id, createdRequest.id);
      setRequests((current) => {
        const withoutTemporary = current.filter((item) => item.id !== temporaryId);
        if (createdRequest.status === "pending") return withoutTemporary;
        return [createdRequest, ...withoutTemporary.filter((item) => item.id !== createdRequest.id)];
      });
      if (createdRequest.status === "pending") {
        setNotice("Pedido enviado. El DJ lo revisará antes de añadirlo a la cola.");
      }
      return { ok: true, status: createdRequest.status };
    } catch (cause) {
      setRequests((current) => current.filter((item) => item.id !== temporaryId));
      setError(cause instanceof Error ? cause.message : "No se pudo enviar el pedido.");
      return { ok: false };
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
      {celebration && (
        <NowPlayingCelebration request={celebration} onDismiss={() => setCelebration(null)} />
      )}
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
              <span className="flex items-center gap-1.5">
                <span className={`live-dot ${connected ? "" : "opacity-40"}`} aria-hidden="true" /> {onlineCount > 0 ? `${onlineCount} conectados` : "Pide una canción"}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span aria-live="polite">{activeRequests.length} en la cola</span>
            </div>
          </div>
        </section>

        <RequestPanel event={event} paused={event.is_paused} onSubmit={submitRequest} />

        {notice && (
          <div role="status" aria-live="polite" className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-[#cfe0a8] bg-[#f4f9e6] px-4 py-3 text-sm text-[#3f541e]">
            {notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso"><X size={16} aria-hidden="true" /></button>
          </div>
        )}
        {error && (
          <div role="alert" aria-live="assertive" className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-[#f0caca] bg-[#fff3f1] px-4 py-3 text-sm text-[#8c352a]">
            {error}<button type="button" onClick={() => setError("")} aria-label="Cerrar error"><X size={16} aria-hidden="true" /></button>
          </div>
        )}

        <GuestQueue
          orderedRequests={orderedRequests}
          activeCount={activeRequests.length}
          votedIds={votedIds}
          votingId={votingId}
          onVote={(songRequest) => void vote(songRequest)}
        />
        <footer className="flex items-center justify-center gap-2 py-8 text-[11px] text-muted">
          <Brand /><span>By Jorge Quintero</span> <span className="text-line" aria-hidden="true">·</span> Hecho para bailar.
        </footer>
      </div>
    </main>
  );
}
