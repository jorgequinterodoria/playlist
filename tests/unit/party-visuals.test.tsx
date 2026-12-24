import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuestQueue } from "@/components/guest/queue";
import { NowPlayingCelebration } from "@/components/guest/now-playing-celebration";
import { EventOverview } from "@/components/host/event-overview";
import { TvBoard } from "@/components/tv/tv-board";
import type { EventRecord, SongRequest } from "@/lib/types";

const baseEvent: EventRecord = {
  id: "event-1",
  name: "Boda de Ana y Luis",
  starts_at: null,
  slug: "boda-ana-luis",
  request_limit: 3,
  approval_mode: true,
  is_paused: false,
  is_public: true,
  pin_required: false,
  created_at: "2026-01-01T00:00:00.000Z",
};

function song(overrides: Partial<SongRequest> & { id: string }): SongRequest {
  return {
    event_id: "event-1",
    title: "Canción",
    artist: "Artista",
    note: "",
    requester: "Invitado",
    status: "approved",
    vote_count: 0,
    is_explicit: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function countMatches(markup: string, pattern: RegExp) {
  return markup.match(pattern)?.length ?? 0;
}

describe("indicadores visuales de fiesta", () => {
  it("animates the current song on the DJ overview and guest queue", () => {
    const overview = renderToStaticMarkup(
      <EventOverview
        requests={[song({ id: "playing", title: "Sonando", status: "playing" })]}
        onlineCount={4}
        onFinishPlaying={() => {}}
      />,
    );
    expect(countMatches(overview, /data-live-equalizer/g)).toBe(1);
    expect(countMatches(overview, /data-playing-boom/g)).toBe(1);

    const guestQueue = renderToStaticMarkup(
      <GuestQueue
        orderedRequests={[
          song({ id: "playing", title: "Sonando", status: "playing" }),
          song({ id: "next", title: "La siguiente" }),
        ]}
        activeCount={2}
        votedIds={new Set()}
        votingId={null}
        onVote={() => {}}
      />,
    );
    expect(countMatches(guestQueue, /data-live-equalizer/g)).toBe(1);
    expect(countMatches(guestQueue, /data-playing-boom/g)).toBe(1);
  });

  it("renders the celebration notice and confetti for an explicit song", () => {
    const markup = renderToStaticMarkup(
      <NowPlayingCelebration
        request={song({ id: "mine", title: "Not Like Us", artist: "Kendrick Lamar", status: "playing", is_explicit: true })}
        onDismiss={() => {}}
      />,
    );
    expect(markup).toContain("¡Tu canción está sonando!");
    expect(markup).toContain("Not Like Us");
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-live="polite"');
    expect(countMatches(markup, /confetti-piece/g)).toBeGreaterThan(10);
    expect(countMatches(markup, /aria-label="Contenido explícito"/g)).toBe(1);
  });

  it("renders the TV board with now playing, upcoming queue, QR and invitee counter", () => {
    const markup = renderToStaticMarkup(
      <TvBoard
        event={baseEvent}
        requests={[
          song({ id: "playing", title: "Not Like Us", artist: "Kendrick Lamar", status: "playing", is_explicit: true }),
          song({ id: "next-high", title: "Lose Yourself", artist: "Eminem", vote_count: 8, is_explicit: true }),
          song({ id: "next-low", title: "Clean Song", artist: "Artista Dos", vote_count: 3 }),
          song({ id: "pending", title: "Hidden Pending", status: "pending" }),
          song({ id: "played", title: "Old Played", status: "played" }),
        ]}
        connected
        onlineCount={7}
        eventUrl="http://localhost:3000/e/boda-ana-luis"
        isFullscreen={false}
        onToggleFullscreen={() => {}}
      />,
    );
    expect(markup).toContain("Boda de Ana y Luis");
    expect(markup).toContain("Sonando ahora");
    expect(markup).toContain("A continuación");
    expect(markup).toContain("Not Like Us");
    expect(markup).toContain("Lose Yourself");
    expect(markup).toContain("Clean Song");
    expect(markup).not.toContain("Hidden Pending");
    expect(markup).not.toContain("Old Played");
    expect(markup).toContain("Código QR para pedir canciones");
    expect(markup).toContain("7 invitados");
    expect(markup).toContain("En vivo");
    expect(countMatches(markup, /data-live-equalizer/g)).toBe(1);
    expect(countMatches(markup, /data-playing-boom/g)).toBe(1);
    expect(countMatches(markup, /aria-label="Contenido explícito"/g)).toBe(2);
  });

  it("shows the idle TV screen and paused notice when nothing is playing", () => {
    const markup = renderToStaticMarkup(
      <TvBoard
        event={{ ...baseEvent, is_paused: true }}
        requests={[]}
        connected={false}
        onlineCount={0}
        eventUrl="http://localhost:3000/e/boda-ana-luis"
        isFullscreen={false}
        onToggleFullscreen={() => {}}
      />,
    );
    expect(markup).toContain("La pista está esperando");
    expect(markup).toContain("Pedidos en pausa");
    expect(markup).toContain('aria-label="Pantalla completa"');
    expect(markup).toContain("Conectando");
    expect(markup).toContain("0 invitados");
  });
});
