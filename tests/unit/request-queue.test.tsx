import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EventOverview } from "@/components/host/event-overview";
import { RequestQueue } from "@/components/host/request-queue";
import type { SongRequest } from "@/lib/types";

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

function explicitBadgeCount(markup: string) {
  return markup.match(/aria-label="Contenido explícito"/g)?.length ?? 0;
}

const queueHandlers = {
  historyHasMore: false,
  loadingMoreHistory: false,
  onLoadMoreHistory: () => {},
  onClearHistory: () => {},
  onMutateRequest: () => {},
  onDeleteRequest: () => {},
};

describe("indicadores de contenido explícito en el panel del DJ", () => {
  it("shows an E badge only for explicit requests in the queue", () => {
    const markup = renderToStaticMarkup(
      <RequestQueue
        {...queueHandlers}
        requests={[
          song({ id: "explicit", title: "Explícita", is_explicit: true }),
          song({ id: "clean", title: "Limpia" }),
        ]}
      />,
    );
    expect(explicitBadgeCount(markup)).toBe(1);
    expect(markup).toContain("Explícita");
    expect(markup).toContain("Limpia");
  });

  it("does not render an E badge when no request is explicit", () => {
    const markup = renderToStaticMarkup(
      <RequestQueue {...queueHandlers} requests={[song({ id: "clean", title: "Limpia" })]} />,
    );
    expect(explicitBadgeCount(markup)).toBe(0);
  });

  it("marks the currently playing song when it is explicit", () => {
    const markup = renderToStaticMarkup(
      <EventOverview
        requests={[song({ id: "playing", title: "Sonando", status: "playing", is_explicit: true })]}
        onlineCount={2}
        onFinishPlaying={() => {}}
      />,
    );
    expect(explicitBadgeCount(markup)).toBe(1);
  });
});
