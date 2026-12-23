import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, hashDevice, verifySecret } from "@/lib/server/security";
import { checkRateLimit, enforceRateLimit } from "@/lib/server/rate-limit";
import { attachDeviceCookie, resolveDevice } from "@/lib/server/device";
import { logServerError } from "@/lib/server/logger";

const PIN_FAILURE_WINDOW_MS = 10 * 60_000;
const PIN_FAILURE_IP_LIMIT = 20;
const PIN_FAILURE_DEVICE_LIMIT = 8;

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const identity = resolveDevice(request);
  const reply = (body: unknown, init?: ResponseInit) =>
    attachDeviceCookie(NextResponse.json(body, init), identity);
  const ip = clientIp(request);

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return reply({ error: "Datos de canción inválidos." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const artist = typeof input.artist === "string" ? input.artist.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const requester = typeof input.requester === "string" ? input.requester.trim() : "";
  if (!title || title.length > 120 || artist.length > 120 || note.length > 240 || requester.length > 40) {
    return reply({ error: "Revisa los campos; hay un límite de caracteres." }, { status: 400 });
  }
  const [deviceAllowed, ipAllowed] = await Promise.all([
    enforceRateLimit(`request:device:${slug}:${identity.deviceId}`, 8),
    enforceRateLimit(`request:ip:${slug}:${ip}`, 120),
  ]);
  if (!deviceAllowed || !ipAllowed) {
    return reply({ error: "Vas muy rápido. Espera un momento antes de pedir otra." }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: event } = await admin
    .from("events")
    .select("id, approval_mode, is_paused, request_limit, pin_required")
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (!event) return reply({ error: "No encontramos este evento." }, { status: 404 });
  if (event.is_paused) return reply({ error: "El anfitrión ha pausado los pedidos." }, { status: 423 });
  if (event.pin_required) {
    const pin = typeof input.pin === "string" ? input.pin.trim() : "";
    const pinIpKey = `pin-fail:ip:${event.id}:${ip}`;
    const pinDeviceKey = `pin-fail:device:${event.id}:${identity.deviceId}`;
    const [ipLocked, deviceLocked] = await Promise.all([
      checkRateLimit(pinIpKey, PIN_FAILURE_IP_LIMIT, PIN_FAILURE_WINDOW_MS),
      checkRateLimit(pinDeviceKey, PIN_FAILURE_DEVICE_LIMIT, PIN_FAILURE_WINDOW_MS),
    ]);
    if (!ipLocked || !deviceLocked) {
      return reply({ error: "Demasiados intentos de PIN. Espera unos minutos antes de intentarlo de nuevo." }, { status: 429 });
    }
    const { data: secret } = await admin.from("event_secrets").select("pin_hash").eq("event_id", event.id).maybeSingle();
    if (!verifySecret(pin, secret?.pin_hash)) {
      await Promise.all([
        enforceRateLimit(pinIpKey, PIN_FAILURE_IP_LIMIT, PIN_FAILURE_WINDOW_MS),
        enforceRateLimit(pinDeviceKey, PIN_FAILURE_DEVICE_LIMIT, PIN_FAILURE_WINDOW_MS),
      ]);
      return reply({ error: "El PIN no es correcto." }, { status: 403 });
    }
  }
  const deviceHash = hashDevice(identity.deviceId, event.id);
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
      return reply({ error: `Ya alcanzaste el límite de ${event.request_limit} pedidos.` }, { status: 429 });
    }
    if (error?.code === "23505") {
      return reply({ error: "Esa canción ya está en la cola." }, { status: 409 });
    }
    logServerError("requests.create", "Could not create song request", error, { slug });
    return reply({ error: "No se pudo enviar el pedido." }, { status: 500 });
  }

  const row = songRequest as Record<string, unknown>;
  const publicRequest = {
    id: row.id,
    event_id: row.event_id,
    title: row.title,
    artist: row.artist,
    note: row.note,
    requester: row.requester,
    status: row.status,
    vote_count: row.vote_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  return reply({ request: publicRequest }, { status: 201 });
}
