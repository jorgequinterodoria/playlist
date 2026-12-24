"use client";

import { ArrowUp, Check, Music2 } from "lucide-react";
import { LiveEqualizer, PlayingBoom } from "@/components/party-visuals";
import { RequestStatusPill } from "@/components/request-status";
import type { SongRequest } from "@/lib/types";

type GuestQueueProps = {
  orderedRequests: SongRequest[];
  activeCount: number;
  votedIds: Set<string>;
  votingId: string | null;
  onVote: (request: SongRequest) => void;
};

export function GuestQueue({ orderedRequests, activeCount, votedIds, votingId, onVote }: GuestQueueProps) {
  return (
    <section className="mt-7">
      <div className="mb-3 flex items-end justify-between px-1">
        <div>
          <p className="eyebrow">LA COLA EN VIVO</p>
          <h2 className="mt-1 text-xl font-semibold">Lo que viene</h2>
        </div>
        <span className="text-xs text-muted" aria-live="polite">{activeCount} {activeCount === 1 ? "pedido" : "pedidos"}</span>
      </div>
      {orderedRequests.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-white/70 px-5 py-10 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-violet/10 text-violet" aria-hidden="true"><Music2 size={20} /></span>
          <p className="mt-3 font-medium">La pista está esperando</p>
          <p className="mt-1 text-sm text-muted">¡Sé el primero en pedir una canción!</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {orderedRequests.map((item, index) => {
            const isVoted = votedIds.has(item.id);
            return (
              <article key={item.id} className={`flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm sm:gap-4 sm:p-4 ${item.status === "playing" ? "border-violet/30 ring-1 ring-violet/10" : "border-line/80"}`}>
                <span className={`relative grid size-10 shrink-0 place-items-center rounded-xl text-xs font-semibold ${item.status === "playing" ? "bg-violet text-white" : index % 3 === 0 ? "bg-[#f5dfc2]" : index % 3 === 1 ? "bg-[#dcd9ff]" : "bg-[#e2edc8]"}`}>
                  {item.status === "playing" ? (
                    <>
                      <PlayingBoom key={item.id} className="rounded-xl" />
                      <LiveEqualizer className="h-4" barClassName="w-[3px] bg-white" />
                    </>
                  ) : (
                    String(index + 1).padStart(2, "0")
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">{item.title}</p>
                    {item.status === "playing" && <RequestStatusPill status={item.status} />}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {item.artist || "Artista desconocido"} <span className="px-1 text-line" aria-hidden="true">·</span> {item.requester}
                  </p>
                  {item.note && <p className="mt-1 truncate text-[11px] italic text-muted">“{item.note}”</p>}
                  {item.status !== "playing" && <div className="mt-1.5"><RequestStatusPill status={item.status} /></div>}
                </div>
                <button
                  type="button"
                  onClick={() => onVote(item)}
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
  );
}
