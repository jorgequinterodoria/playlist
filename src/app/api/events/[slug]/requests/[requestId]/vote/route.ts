import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, hashDevice, isUuid } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { attachDeviceCookie, resolveDevice } from "@/lib/server/device";
import { logServerError } from "@/lib/server/logger";

const VOTABLE_STATUSES = ["approved", "playing"];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string; requestId: string }> },
) {
  const { slug, requestId } = await params;
  const identity = resolveDevice(request);
  const reply = (body: unknown, init?: ResponseInit) =>
    attachDeviceCookie(NextResponse.json(body, init), identity);
  const ip = clientIp(request);

  if (!isUuid(requestId)) {
    return reply({ error: "El pedido no es válido." }, { status: 400 });
  }

  const [deviceAllowed, ipAllowed] = await Promise.all([
    enforceRateLimit(`vote:device:${slug}:${identity.deviceId}`, 30),
    enforceRateLimit(`vote:ip:${slug}:${ip}`, 300),
  ]);
  if (!deviceAllowed || !ipAllowed) {
    return reply({ error: "Demasiados votos. Intenta de nuevo en un momento." }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("id").eq("slug", slug).eq("is_public", true).maybeSingle();
  if (!event) return reply({ error: "No encontramos este evento." }, { status: 404 });
  const { data: songRequest } = await admin
    .from("song_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("event_id", event.id)
    .maybeSingle();
  if (!songRequest || !VOTABLE_STATUSES.includes(songRequest.status)) {
    return reply({ error: "Este pedido ya no admite votos." }, { status: 409 });
  }

  const voterHash = hashDevice(identity.deviceId, `${event.id}:${requestId}`);
  const { error } = await admin.from("request_votes").insert({ request_id: requestId, voter_hash: voterHash });
  if (error?.code === "23505") {
    return reply({ error: "Ya votaste por esta canción." }, { status: 409 });
  }
  if (error) {
    logServerError("requests.vote", "Could not save vote", error, { slug, requestId });
    return reply({ error: "No se pudo guardar tu voto." }, { status: 500 });
  }
  return reply({ ok: true }, { status: 201 });
}
