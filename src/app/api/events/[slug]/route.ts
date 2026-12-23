import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventRecord, SongRequest } from "@/lib/types";
import { isEventManager } from "@/lib/server/event-access";
import { attachDeviceCookie, resolveDevice } from "@/lib/server/device";

const PUBLIC_REQUEST_STATUSES = ["approved", "playing", "played"];

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const identity = resolveDevice(request);
  const reply = (body: unknown, init?: ResponseInit) =>
    attachDeviceCookie(NextResponse.json(body, init), identity);

  const admin = createAdminClient();
  const { data: event, error: eventError } = await admin
    .from("events")
    .select("id, name, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at")
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (eventError) {
    console.error("Could not load event:", eventError.message);
    return reply({ error: "No se pudo cargar el evento." }, { status: 500 });
  }
  if (!event) return reply({ error: "No encontramos este evento." }, { status: 404 });

  const isHost = await isEventManager(slug, request);
  let requestsQuery = admin
    .from("song_requests")
    .select("id, event_id, title, artist, note, requester, status, vote_count, created_at, updated_at")
    .eq("event_id", event.id)
    .order("created_at", { ascending: false })
    .limit(60);
  if (!isHost) requestsQuery = requestsQuery.in("status", PUBLIC_REQUEST_STATUSES);
  const { data: requests, error: requestsError } = await requestsQuery;
  if (requestsError) {
    console.error("Could not load requests:", requestsError.message);
    return reply({ error: "No se pudieron cargar las canciones." }, { status: 500 });
  }
  return reply({ event: event as EventRecord, requests: (requests ?? []) as SongRequest[] });
}
