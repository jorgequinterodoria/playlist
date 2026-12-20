import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientDevice, hashDevice } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string; requestId: string }> },
) {
  const { slug, requestId } = await params;
  const body: unknown = await request.json().catch(() => null);
  const deviceId = clientDevice(
    request,
    body && typeof body === "object" ? (body as Record<string, unknown>).deviceId : null,
  );
  if (!enforceRateLimit(`vote:${slug}:${deviceId}`, 30)) {
    return NextResponse.json({ error: "Demasiados votos. Intenta de nuevo en un momento." }, { status: 429 });
  }
  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("id").eq("slug", slug).eq("is_public", true).maybeSingle();
  if (!event) return NextResponse.json({ error: "No encontramos este evento." }, { status: 404 });
  const { data: songRequest } = await admin
    .from("song_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("event_id", event.id)
    .maybeSingle();
  if (!songRequest || songRequest.status === "rejected" || songRequest.status === "played") {
    return NextResponse.json({ error: "Este pedido ya no admite votos." }, { status: 409 });
  }

  const voterHash = hashDevice(deviceId, `${event.id}:${requestId}`);
  const { error } = await admin.from("request_votes").insert({ request_id: requestId, voter_hash: voterHash });
  if (error?.code === "23505") {
    return NextResponse.json({ error: "Ya votaste por esta canción." }, { status: 409 });
  }
  if (error) {
    console.error("Could not save vote:", error.message);
    return NextResponse.json({ error: "No se pudo guardar tu voto." }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
