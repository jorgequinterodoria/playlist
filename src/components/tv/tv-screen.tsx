"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { TvBoard } from "@/components/tv/tv-board";
import { useEventRealtime } from "@/components/use-event-realtime";
import { getDeviceId } from "@/lib/client/device";
import { readJson } from "@/lib/client/http";
import { mergeEventUpdate, reconcilePolledRequests } from "@/lib/realtime";
import type { EventRecord, EventResponse, SongRequest } from "@/lib/types";

type TvScreenProps = {
  slug: string;
  initialEvent: EventRecord;
  initialRequests: SongRequest[];
};

const subscribeOrigin = () => () => {};

function getBrowserOrigin() {
  return window.location.origin;
}

function getServerOrigin() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
}

export function TvScreen({ slug, initialEvent, initialRequests }: TvScreenProps) {
  const [event, setEvent] = useState(initialEvent);
  const [requests, setRequests] = useState(initialRequests);
  const [deviceId] = useState(() => typeof window === "undefined" ? "" : getDeviceId());
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const origin = useSyncExternalStore(subscribeOrigin, getBrowserOrigin, getServerOrigin);
  const eventUrl = `${origin}/e/${slug}`;

  useEventRealtime({
    eventId: event.id,
    deviceId,
    role: "tv",
    setEvent,
    setRequests,
    setConnected,
    setOnlineCount,
  });

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Realtime is the primary feed; polling keeps a projector fresh if the socket drops.
  useEffect(() => {
    if (connected) return;
    let cancelled = false;
    let inFlight = false;

    async function poll() {
      if (cancelled || inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!response.ok) return;
        const payload = await readJson<EventResponse>(response, "No se pudo actualizar el evento.");
        if (cancelled || !payload.event) return;
        setEvent((current) => mergeEventUpdate(current, payload.event));
        setRequests((current) => reconcilePolledRequests(current, payload.requests ?? []));
      } catch {
        // Realtime or the next poll will retry; transient failures stay silent on the big screen.
      } finally {
        inFlight = false;
      }
    }

    const timer = window.setInterval(() => void poll(), 8_000);
    function handleVisibility() {
      if (document.visibilityState === "visible") void poll();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [connected, slug]);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Browsers without the Fullscreen API keep the TV layout as-is.
    }
  }

  return (
    <TvBoard
      event={event}
      requests={requests}
      connected={connected}
      onlineCount={onlineCount}
      eventUrl={eventUrl}
      isFullscreen={isFullscreen}
      onToggleFullscreen={() => void toggleFullscreen()}
    />
  );
}
