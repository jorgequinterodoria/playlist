"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import { getSupabaseBrowserClient, syncRealtimeAuth } from "@/lib/supabase/browser";
import {
  applyGuestRequestChange,
  countOnlineGuests,
  mergeEventUpdate,
  type RealtimeChange,
} from "@/lib/realtime";
import type { EventRecord, SongRequest } from "@/lib/types";

type UseEventRealtimeParams = {
  eventId: string;
  deviceId: string;
  role?: "guest" | "tv";
  setEvent: Dispatch<SetStateAction<EventRecord>>;
  setRequests: Dispatch<SetStateAction<SongRequest[]>>;
  setConnected: (connected: boolean) => void;
  setOnlineCount: (count: number) => void;
};

export function useEventRealtime({
  eventId,
  deviceId,
  role = "guest",
  setEvent,
  setRequests,
  setConnected,
  setOnlineCount,
}: UseEventRealtimeParams) {
  useEffect(() => {
    if (!eventId || (role === "guest" && !deviceId)) return;
    const supabase = getSupabaseBrowserClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const presenceKey = role === "tv" ? `tv:${deviceId || "screen"}` : deviceId;

    async function subscribe() {
      await syncRealtimeAuth(supabase);
      if (cancelled) return;
      channel = supabase
        .channel(`event:${eventId}`, { config: { presence: { key: presenceKey } } })
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "song_requests",
          filter: `event_id=eq.${eventId}`,
        }, (payload) => {
          setRequests((current) => applyGuestRequestChange(current, payload as unknown as RealtimeChange<SongRequest>));
        })
        .on("postgres_changes", {
          event: "UPDATE",
          schema: "public",
          table: "events",
          filter: `id=eq.${eventId}`,
        }, (payload) => {
          const row = payload.new as Partial<EventRecord>;
          setEvent((current) => mergeEventUpdate(current, row));
        })
        .on("presence", { event: "sync" }, () => {
          setOnlineCount(countOnlineGuests(channel?.presenceState() ?? {}));
        })
        .subscribe((status) => {
          setConnected(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") {
            void channel?.track({ role, online_at: new Date().toISOString() });
          }
        });
    }

    void subscribe();
    return () => {
      cancelled = true;
      setConnected(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [eventId, deviceId, role, setEvent, setRequests, setConnected, setOnlineCount]);
}
