import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientDevice, hashDevice, hashSecret } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Datos de canción inválidos." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const artist = typeof input.artist === "string" ? input.artist.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const requester = typeof input.requester === "string" ? input.requester.trim() : "";
  const deviceId = clientDevice(request, input.deviceId);
  if (!title || title.length > 120 || artist.length > 120 || note.length > 240 || requester.length > 40) {
    return NextResponse.json({ error: "Revisa los campos; hay un límite de caracteres." }, { status: 400 });
  }
  if (!enforceRateLimit(`request:${slug}:${deviceId}`, 8)) {
    return NextResponse.json({ error: "Vas muy rápido. Espera un momento antes de pedir otra." }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: event } = await admin
    .from("events")
    .select("id, approval_mode, is_paused, request_limit, pin_required")
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (!event) return NextResponse.json({ error: "No encontramos este evento." }, { status: 404 });
  if (event.is_paused) return NextResponse.json({ error: "El anfitrión ha pausado los pedidos." }, { status: 423 });
  if (event.pin_required) {
    const pin = typeof input.pin === "string" ? input.pin.trim() : "";
    const { data: secret } = await admin.from("event_secrets").select("pin_hash").eq("event_id", event.id).single();
    if (!secret?.pin_hash || hashSecret(pin) !== secret.pin_hash) {
      return NextResponse.json({ error: "El PIN no es correcto." }, { status: 403 });
    }
  }
  const deviceHash = hashDevice(deviceId, event.id);
  const { data: songRequest, error } = await admin.rpc("submit_song_request", {
    p_event_id: event.id,
    p_title: title,
    p_artist: artist,
    p_note: note,
    p_requester: requester || "Invitado",
    p_device_hash: deviceHash,
    p_request_limit: event.request_limit,
    p_approval_mode: event.approval_mode,
  });
  if (error || !songRequest) {
    if (error?.message.includes("REQUEST_LIMIT")) {
      return NextResponse.json({ error: `Ya alcanzaste el límite de ${event.request_limit} pedidos.` }, { status: 429 });
    }
    if (error?.code === "23505") {
      return NextResponse.json({ error: "Esa canción ya está en la cola." }, { status: 409 });
    }
    console.error("Could not create song request:", error?.message);
    return NextResponse.json({ error: "No se pudo enviar el pedido." }, { status: 500 });
  }
  const { data: publicRequest, error: publicError } = await admin
    .from("song_requests")
    .select("id, event_id, title, artist, note, requester, status, vote_count, created_at, updated_at")
    .eq("id", songRequest.id)
    .single();
  if (publicError || !publicRequest) {
    console.error("Could not load submitted request:", publicError?.message);
    return NextResponse.json({ error: "El pedido se guardó, pero no se pudo mostrar." }, { status: 500 });
  }
  return NextResponse.json({ request: publicRequest }, { status: 201 });
}
