"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownWideNarrow, ArrowUpRight, Check, CheckCheck, LoaderCircle, Music2, Play, Search, Trash2, X,
} from "lucide-react";
import { ExplicitBadge } from "@/components/explicit-badge";
import { LiveEqualizer, PlayingBoom } from "@/components/party-visuals";
import { RequestStatusPill } from "@/components/request-status";
import { filterDashboardRequests } from "@/lib/queue";
import type { RequestStatus, SongRequest } from "@/lib/types";

const FILTERS: Array<"all" | RequestStatus> = ["all", "pending", "approved", "playing", "played", "rejected"];
const FILTER_LABELS: Record<"all" | RequestStatus, string> = {
  all: "Todo",
  pending: "Pendientes",
  approved: "En cola",
  playing: "Sonando",
  played: "Reproducidas",
  rejected: "Rechazadas",
};

type RequestQueueProps = {
  requests: SongRequest[];
  historyHasMore: boolean;
  loadingMoreHistory: boolean;
  onLoadMoreHistory: () => void;
  onClearHistory: () => void;
  onMutateRequest: (request: SongRequest, status: RequestStatus) => void;
  onDeleteRequest: (request: SongRequest) => void;
};

export function RequestQueue({
  requests,
  historyHasMore,
  loadingMoreHistory,
  onLoadMoreHistory,
  onClearHistory,
  onMutateRequest,
  onDeleteRequest,
}: RequestQueueProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus>("all");
  const filteredRequests = useMemo(
    () => filterDashboardRequests(requests, statusFilter, query),
    [requests, statusFilter, query],
  );
  const pendingCount = requests.filter((item) => item.status === "pending").length;

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
      <div className="border-b border-line p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Cola de canciones</h2>
            <p className="mt-0.5 text-xs text-muted">Ordenada por votos y prioridad de reproducción</p>
          </div>
          <button type="button" onClick={onClearHistory} className="button-quiet shrink-0 text-xs">
            <Trash2 size={14} /><span className="hidden sm:inline">Limpiar historial</span><span className="sm:hidden">Limpiar</span>
          </button>
        </div>
        <label className="relative mt-4 block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar canción, artista o persona..." aria-label="Buscar pedidos" className="input-field input-icon-field h-10" />
        </label>
        <div className="hide-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {FILTERS.map((filter) => (
            <button
              type="button"
              key={filter}
              aria-pressed={statusFilter === filter}
              onClick={() => setStatusFilter(filter)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${statusFilter === filter ? "bg-ink text-white" : "bg-cloud text-muted hover:bg-line/60"}`}
            >
              {FILTER_LABELS[filter]}
              {filter === "pending" && pendingCount > 0 && <span className="ml-1.5 rounded-full bg-lime px-1.5 py-0.5 text-[9px] text-ink">{pendingCount}</span>}
            </button>
          ))}
        </div>
      </div>
      {filteredRequests.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-cloud text-muted"><ArrowDownWideNarrow size={20} /></span>
          <p className="mt-3 text-sm font-medium">{requests.length ? "No hay resultados con este filtro" : "Todavía no hay pedidos"}</p>
          <p className="mt-1 text-xs text-muted">{requests.length ? "Prueba otra búsqueda o estado." : "Comparte el QR para invitar a la gente a pedir canciones."}</p>
        </div>
      ) : (
        <div className="divide-y divide-line/70">
          {filteredRequests.map((item) => (
            <article key={item.id} className={`flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 ${item.status === "playing" ? "bg-violet/[.035]" : ""}`}>
              <span className={`relative grid size-10 shrink-0 place-items-center rounded-xl ${item.status === "playing" ? "bg-violet text-white" : item.status === "pending" ? "bg-[#f6e5c4] text-[#916419]" : "bg-cloud text-ink"}`}>
                {item.status === "playing" ? (
                  <>
                    <PlayingBoom key={item.id} className="rounded-xl" />
                    <LiveEqualizer className="h-4" barClassName="w-[3px] bg-white" />
                  </>
                ) : (
                  <Music2 size={18} aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold">{item.title}</p>
                  {item.is_explicit && <ExplicitBadge />}
                  <RequestStatusPill status={item.status} />
                </div>
                <p className="mt-1 truncate text-xs text-muted">
                  {item.artist || "Artista desconocido"} <span className="px-1 text-line">·</span> pedido por {item.requester}
                  {item.note && <span className="italic"> · “{item.note}”</span>}
                </p>
                <p className="mt-1 text-[10px] text-muted">{new Date(item.created_at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="flex items-center gap-1 text-xs font-semibold text-violet"><ArrowUpRight size={14} />{item.vote_count}</span>
                {item.status === "pending" && (
                  <button type="button" title="Aprobar pedido" aria-label={`Aprobar ${item.title}`} onClick={() => onMutateRequest(item, "approved")} className="action-icon bg-[#e7f2d5] text-[#486321] hover:bg-[#d8eabd]">
                    <CheckCheck size={16} aria-hidden="true" />
                  </button>
                )}
                {(item.status === "pending" || item.status === "approved") && (
                  <button type="button" title="Reproducir ahora" aria-label={`Reproducir ahora ${item.title}`} onClick={() => onMutateRequest(item, "playing")} className="action-icon bg-ink text-white hover:bg-violet">
                    <Play size={15} fill="currentColor" aria-hidden="true" />
                  </button>
                )}
                {item.status === "playing" && (
                  <button type="button" title="Marcar como reproducida" aria-label={`Marcar como reproducida ${item.title}`} onClick={() => onMutateRequest(item, "played")} className="action-icon bg-cloud text-ink hover:bg-line">
                    <Check size={16} aria-hidden="true" />
                  </button>
                )}
                {item.status !== "rejected" && item.status !== "played" && (
                  <button type="button" title="Rechazar / ocultar" aria-label={`Rechazar ${item.title}`} onClick={() => onMutateRequest(item, "rejected")} className="action-icon bg-[#fff0ee] text-[#a14337] hover:bg-[#ffe0da]">
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
                {(item.status === "played" || item.status === "rejected") && (
                  <button type="button" title="Eliminar del historial" aria-label={`Eliminar del historial ${item.title}`} onClick={() => onDeleteRequest(item)} className="action-icon bg-cloud text-muted hover:text-[#a14337]">
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {historyHasMore && (
        <div className="border-t border-line p-3 text-center">
          <button type="button" onClick={onLoadMoreHistory} disabled={loadingMoreHistory} className="button-subtle">
            {loadingMoreHistory ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <ArrowDownWideNarrow size={14} aria-hidden="true" />}
            {loadingMoreHistory ? "Cargando historial..." : "Cargar pedidos anteriores"}
          </button>
        </div>
      )}
    </section>
  );
}
