import { Check, Clock3, Headphones, Music2, Radio } from "lucide-react";
import { ExplicitBadge } from "@/components/explicit-badge";
import { LiveEqualizer, PlayingBoom } from "@/components/party-visuals";
import type { SongRequest } from "@/lib/types";

type EventOverviewProps = {
  requests: SongRequest[];
  onlineCount: number;
  onFinishPlaying: (request: SongRequest) => void;
};

export function EventOverview({ requests, onlineCount, onFinishPlaying }: EventOverviewProps) {
  const liveCount = requests.filter((item) => ["pending", "approved", "playing"].includes(item.status)).length;
  const pendingCount = requests.filter((item) => item.status === "pending").length;
  const playingRequest = requests.find((item) => item.status === "playing");
  const stats = [
    { label: "En la cola", value: liveCount, icon: Music2, tone: "bg-violet/10 text-violet" },
    { label: "Por aprobar", value: pendingCount, icon: Clock3, tone: "bg-[#f6e5c4] text-[#916419]" },
    { label: "Invitados activos", value: onlineCount, icon: Radio, tone: "bg-[#e3edcc] text-[#536b2d]" },
    { label: "Ahora suena", value: playingRequest ? "1" : "—", icon: Headphones, tone: "bg-[#ddd9ff] text-violet" },
  ];

  return (
    <>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumen del evento">
        <span className="sr-only" role="status" aria-live="polite">{liveCount} en la cola, {pendingCount} por aprobar.</span>
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className="rounded-2xl border border-line bg-white p-3.5 shadow-sm sm:p-4">
            <span className={`grid size-8 place-items-center rounded-xl ${tone}`}><Icon size={16} /></span>
            <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
            <p className="mt-0.5 text-[11px] text-muted sm:text-xs">{label}</p>
          </article>
        ))}
      </section>
      {playingRequest && (
        <section className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-card">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-lime" aria-hidden="true">
            <PlayingBoom key={playingRequest.id} className="rounded-xl" />
            <LiveEqualizer className="h-5" barClassName="w-1 bg-lime" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] uppercase tracking-[.16em] text-white/70">Sonando ahora</p>
            <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
              <span className="truncate">{playingRequest.title}</span>
              {playingRequest.is_explicit && <ExplicitBadge inverted />}
              <span className="truncate font-normal text-white/70">· {playingRequest.artist}</span>
            </p>
          </div>
          <button type="button" onClick={() => onFinishPlaying(playingRequest)} className="button-on-dark"><Check size={14} aria-hidden="true" /> Terminó</button>
        </section>
      )}
    </>
  );
}
