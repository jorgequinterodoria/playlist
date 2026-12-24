import type { CSSProperties } from "react";
import { X } from "lucide-react";
import { ExplicitBadge } from "@/components/explicit-badge";
import { LiveEqualizer } from "@/components/party-visuals";
import type { SongRequest } from "@/lib/types";

type ConfettiPiece = {
  left: number;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
  color: string;
  width: number;
  height: number;
  round?: boolean;
};

const CONFETTI_PIECES: ConfettiPiece[] = [
  { left: 6, delay: 0, duration: 2.5, drift: 46, spin: 540, color: "#d7ed85", width: 8, height: 14 },
  { left: 12, delay: 0.15, duration: 3.1, drift: -38, spin: -620, color: "#705bc8", width: 7, height: 11, round: true },
  { left: 19, delay: 0.32, duration: 2.7, drift: 54, spin: 480, color: "#ffc9ad", width: 9, height: 13 },
  { left: 26, delay: 0.08, duration: 3.3, drift: -52, spin: 700, color: "#c4c0ff", width: 7, height: 12 },
  { left: 33, delay: 0.42, duration: 2.6, drift: 34, spin: -540, color: "#d7ed85", width: 8, height: 15, round: true },
  { left: 40, delay: 0.2, duration: 2.9, drift: -44, spin: 640, color: "#ffffff", width: 6, height: 11 },
  { left: 47, delay: 0.52, duration: 3.2, drift: 60, spin: -760, color: "#705bc8", width: 8, height: 13 },
  { left: 54, delay: 0.05, duration: 2.4, drift: -34, spin: 520, color: "#f6e5c4", width: 9, height: 12, round: true },
  { left: 61, delay: 0.36, duration: 3, drift: 48, spin: -600, color: "#d7ed85", width: 7, height: 14 },
  { left: 68, delay: 0.18, duration: 2.8, drift: -58, spin: 680, color: "#ffc9ad", width: 8, height: 12 },
  { left: 75, delay: 0.46, duration: 3.3, drift: 40, spin: -540, color: "#c4c0ff", width: 7, height: 13, round: true },
  { left: 81, delay: 0.1, duration: 2.6, drift: -46, spin: 620, color: "#ffffff", width: 6, height: 10 },
  { left: 87, delay: 0.28, duration: 3, drift: 52, spin: -700, color: "#705bc8", width: 8, height: 14 },
  { left: 93, delay: 0.02, duration: 2.7, drift: -40, spin: 580, color: "#d7ed85", width: 9, height: 12, round: true },
];

export function NowPlayingCelebration({
  request,
  onDismiss,
}: {
  request: SongRequest;
  onDismiss: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-50 mx-auto flex max-w-md justify-center px-4 sm:top-24">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {CONFETTI_PIECES.map((piece, index) => (
          <span
            key={index}
            className="confetti-piece"
            style={{
              left: `${piece.left}%`,
              width: piece.width,
              height: piece.height,
              backgroundColor: piece.color,
              borderRadius: piece.round ? "999px" : "2px",
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              "--confetti-drift": `${piece.drift}px`,
              "--confetti-spin": `${piece.spin}deg`,
            } as CSSProperties}
          />
        ))}
      </div>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="celebration-card pointer-events-auto relative w-full overflow-hidden rounded-3xl bg-ink px-4 py-4 text-white shadow-phone ring-1 ring-lime/40"
      >
        <div className="flex items-center gap-3">
          <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-lime/15 text-lime" aria-hidden="true">
            <LiveEqualizer className="h-5" barClassName="w-[3px] bg-lime" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-lime">¡Tu canción está sonando!</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
              <span className="truncate">{request.title}</span>
              {request.is_explicit && <ExplicitBadge inverted />}
            </p>
            <p className="mt-0.5 truncate text-xs text-white/65">{request.artist || "Artista desconocido"}</p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso de canción sonando"
            className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/10 text-white/80 transition hover:bg-white/20"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
