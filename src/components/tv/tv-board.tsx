"use client";

import { Maximize2, Minimize2, Music2, Radio, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Brand } from "@/components/brand";
import { ExplicitBadge } from "@/components/explicit-badge";
import { LiveEqualizer, PlayingBoom } from "@/components/party-visuals";
import { selectNowPlaying, selectUpcomingRequests } from "@/lib/queue";
import type { EventRecord, SongRequest } from "@/lib/types";

type TvBoardProps = {
  event: EventRecord;
  requests: SongRequest[];
  connected: boolean;
  onlineCount: number;
  eventUrl: string;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
};

export function TvBoard({
  event,
  requests,
  connected,
  onlineCount,
  eventUrl,
  isFullscreen,
  onToggleFullscreen,
}: TvBoardProps) {
  const nowPlaying = selectNowPlaying(requests);
  const upcoming = selectUpcomingRequests(requests, 4);
  const queuedCount = requests.filter((item) => item.status === "approved").length;

  return (
    <main className="tv-stage relative flex min-h-screen flex-col overflow-hidden text-white">
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 py-5 sm:px-10 lg:px-14 lg:py-7">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Brand light />
          <span className="hidden h-6 w-px bg-white/15 sm:block" aria-hidden="true" />
          <h1 className="truncate text-base font-semibold tracking-tight sm:text-xl lg:text-2xl">{event.name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {event.is_paused && (
            <span className="rounded-full bg-[#fff3d6] px-3 py-1.5 text-[11px] font-semibold text-[#6d4b16]">
              Pedidos en pausa
            </span>
          )}
          <span
            role="status"
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-[11px] font-medium text-white/80"
          >
            <span className={`live-dot ${connected ? "" : "opacity-40"}`} aria-hidden="true" />
            {connected ? "En vivo" : "Conectando"}
          </span>
          <span
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-[11px] font-medium text-white/80"
            aria-label={`${onlineCount} ${onlineCount === 1 ? "invitado conectado" : "invitados conectados"}`}
          >
            <Users size={13} aria-hidden="true" />
            <span aria-live="polite">{onlineCount} {onlineCount === 1 ? "invitado" : "invitados"}</span>
          </span>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
            title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
            className="grid size-9 place-items-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
          >
            {isFullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="relative z-10 grid flex-1 gap-5 px-6 pb-7 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(270px,340px)] lg:gap-8 lg:px-14 lg:pb-10">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
          <section
            aria-labelledby="tv-now-playing-heading"
            className="relative flex min-h-[300px] flex-1 flex-col justify-center overflow-hidden rounded-[2rem] border border-white/10 bg-white/[.04] p-6 shadow-phone sm:p-8 lg:p-10"
          >
            <div
              className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-violet/35 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex items-center gap-3">
              <span
                className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-lime/15 text-lime"
                aria-hidden="true"
              >
                <PlayingBoom key={nowPlaying?.id ?? "idle"} className="rounded-2xl" />
                <LiveEqualizer className="h-6" barClassName="w-1 bg-lime" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.22em] text-lime">EN LA CABINA</p>
                <h2 id="tv-now-playing-heading" className="mt-0.5 text-lg font-semibold">Sonando ahora</h2>
              </div>
            </div>

            {nowPlaying ? (
              <div className="relative mt-8">
                <p className="break-words text-4xl font-semibold leading-[1.04] tracking-[-.04em] sm:text-5xl lg:text-6xl xl:text-7xl">
                  {nowPlaying.title}
                  {nowPlaying.is_explicit && <ExplicitBadge inverted className="ml-2 inline-grid align-middle sm:ml-3" />}
                </p>
                <p className="mt-4 break-words text-xl font-medium text-white/80 sm:text-2xl lg:text-3xl">
                  {nowPlaying.artist || "Artista desconocido"}
                </p>
                <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/55">
                  <span>Pedida por {nowPlaying.requester}</span>
                  {nowPlaying.note && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="italic">“{nowPlaying.note}”</span>
                    </>
                  )}
                </p>
              </div>
            ) : (
              <div className="relative mt-8">
                <p className="max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                  La pista está esperando
                </p>
                <p className="mt-3 max-w-xl text-base leading-7 text-white/60 sm:text-lg">
                  Escanea el QR, busca tu canción favorita y arranca la fiesta.
                </p>
              </div>
            )}
          </section>

          <section
            aria-labelledby="tv-upcoming-heading"
            className="rounded-[2rem] border border-white/10 bg-white/[.04] p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/45">LA COLA EN VIVO</p>
                <h2 id="tv-upcoming-heading" className="mt-1 text-lg font-semibold sm:text-xl">A continuación</h2>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
                {queuedCount} {queuedCount === 1 ? "pedido" : "pedidos"}
              </span>
            </div>
            {upcoming.length > 0 ? (
              <ol className="mt-4 grid gap-2 sm:grid-cols-2">
                {upcoming.map((item, index) => (
                  <li
                    key={item.id}
                    className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/[.06] px-3 py-2.5"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 font-mono text-[11px] text-lime">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
                        <span className="truncate">{item.title}</span>
                        {item.is_explicit && <ExplicitBadge inverted />}
                      </p>
                      <p className="truncate text-xs text-white/55">{item.artist || "Artista desconocido"}</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-lime">↑ {item.vote_count}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-white/15 px-4 py-4 text-sm text-white/55">
                La cola está libre. El siguiente pedido aparecerá aquí al instante.
              </p>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4" aria-label="Pide tu canción">
          <section className="rounded-[2rem] bg-lime p-5 text-ink sm:p-6">
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-ink/60">DESDE TU MÓVIL</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Pide tu canción</h2>
            <div className="mx-auto mt-4 grid max-w-[240px] place-items-center rounded-3xl bg-white p-3 shadow-sm">
              <QRCodeSVG
                value={eventUrl}
                size={220}
                level="M"
                includeMargin
                bgColor="#ffffff"
                fgColor="#20212b"
                title="Código QR para pedir canciones"
                aria-label="Código QR para pedir canciones"
              />
            </div>
            <p className="mt-4 text-center text-sm font-medium text-ink/75">Escanea, pide y vota en vivo</p>
            <p className="mt-2 truncate rounded-xl bg-ink/10 px-3 py-2 text-center font-mono text-[10px] text-ink/70">
              {eventUrl}
            </p>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/[.04] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Radio size={15} className="text-lime" aria-hidden="true" />
              Fiesta en directo
            </div>
            <p className="mt-2 text-sm leading-6 text-white/60">
              La cola, los votos y la canción actual se actualizan solos en esta pantalla.
            </p>
            <p className="mt-3 flex items-center gap-2 text-xs text-white/50">
              <Music2 size={13} aria-hidden="true" />
              {queuedCount} en la cola · {onlineCount} en la fiesta
            </p>
          </section>
        </aside>
      </div>
    </main>
  );
}
