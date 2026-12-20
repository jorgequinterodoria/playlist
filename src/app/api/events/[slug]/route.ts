import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventRecord, SongRequest } from "@/lib/types";
import { isEventHost, requestHostKey } from "@/lib/server/security";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = createAdminClient();
  const { data: event, error: eventError } = await admin
    .from("events")
    .select("id, name, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at")
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (eventError) {
    console.error("Could not load event:", eventError.message);
    return NextResponse.json({ error: "No se pudo cargar el evento." }, { status: 500 });
  }
  if (!event) return NextResponse.json({ error: "No encontramos este evento." }, { status: 404 });

  const isHost = await isEventHost(slug, requestHostKey(request));
  let requestsQuery = admin
    .from("song_requests")
    .select("id, event_id, title, artist, note, requester, status, vote_count, created_at, updated_at")
    .eq("event_id", event.id)
    .order("created_at", { ascending: false })
    .limit(60);
  if (!isHost) requestsQuery = requestsQuery.neq("status", "rejected");
  const { data: requests, error: requestsError } = await requestsQuery;
  if (requestsError) {
    console.error("Could not load requests:", requestsError.message);
    return NextResponse.json({ error: "No se pudieron cargar las canciones." }, { status: 500 });
  }
  return NextResponse.json({ event: event as EventRecord, requests: (requests ?? []) as SongRequest[] });
}
