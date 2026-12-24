"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import { getSupabaseBrowserClient, syncRealtimeAuth } from "@/lib/supabase/browser";
import {
  applyGuestRequestChange,
  mergeEventUpdate,
  type RealtimeChange,
} from "@/lib/realtime";
import type { EventRecord, SongRequest } from "@/lib/types";

type UseGuestRealtimeParams = {
  eventId: string;
  deviceId: string;
  setEvent: Dispatch<SetStateAction<EventRecord>>;
  setRequests: Dispatch<SetStateAction<SongRequest[]>>;
  setConnected: (connected: boolean) => void;
  setOnlineCount: (count: number) => void;
};

export function useGuestRealtime({
  eventId,
  deviceId,
  setEvent,
  setRequests,
  setConnected,
  setOnlineCount,
}: UseGuestRealtimeParams) {
  useEffect(() => {
    if (!eventId || !deviceId) return;
    const supabase = getSupabaseBrowserClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function subscribe() {
      await syncRealtimeAuth(supabase);
      if (cancelled) return;
      channel = supabase
        .channel(`event:${eventId}`, { config: { presence: { key: deviceId } } })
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
          setOnlineCount(Object.keys(channel?.presenceState() ?? {}).length);
        })
        .subscribe((status) => {
          setConnected(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") {
            void channel?.track({ online_at: new Date().toISOString() });
          }
        });
    }

    void subscribe();
    return () => {
      cancelled = true;
      setConnected(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [eventId, deviceId, setEvent, setRequests, setConnected, setOnlineCount]);
}
