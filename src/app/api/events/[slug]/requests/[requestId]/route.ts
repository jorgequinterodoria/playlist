import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEventManager } from "@/lib/server/event-access";
import { clientIp, isUuid } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { logServerError } from "@/lib/server/logger";
import { REQUEST_PUBLIC_COLUMNS } from "@/lib/server/event-data";
import type { RequestStatus } from "@/lib/types";

const statuses: RequestStatus[] = ["pending", "approved", "playing", "played", "rejected"];

async function resolveManagedEvent(slug: string, request: Request) {
  const admin = createAdminClient();
  const { data: event, error } = await admin
    .from("events")
    .select("id, owner_id")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    logServerError("events.manage.lookup", "Could not load event", error, { slug });
    return { response: NextResponse.json({ error: "No se pudo cargar el evento." }, { status: 500 }) };
  }
  if (!event) {
    return { response: NextResponse.json({ error: "No encontramos este evento." }, { status: 404 }) };
  }
  if (!(await isEventManager(event, request))) {
    return { response: NextResponse.json({ error: "Acceso de anfitrión no válido." }, { status: 401 }) };
  }
  return { event };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; requestId: string }> }) {
  const { slug, requestId } = await params;
  if (!isUuid(requestId)) {
    return NextResponse.json({ error: "El pedido no es válido." }, { status: 400 });
  }
  if (!(await enforceRateLimit(`manage-request:${slug}:${clientIp(request)}`, 300))) {
    return NextResponse.json({ error: "Demasiados cambios seguidos. Espera un momento." }, { status: 429 });
  }
  const body: unknown = await request.json().catch(() => null);
  const status = body && typeof body === "object" ? (body as Record<string, unknown>).status : null;
  if (typeof status !== "string" || !statuses.includes(status as RequestStatus)) {
    return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
  }
  const access = await resolveManagedEvent(slug, request);
  if (!access.event) return access.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("song_requests")
    .update({ status })
    .eq("id", requestId)
    .eq("event_id", access.event.id)
    .select(REQUEST_PUBLIC_COLUMNS)
    .maybeSingle();
  if (error) {
    logServerError("requests.update", "Could not update request", error, { slug, requestId });
    return NextResponse.json({ error: "No se pudo actualizar el pedido." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "No encontramos este pedido." }, { status: 404 });
  return NextResponse.json({ request: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; requestId: string }> }) {
  const { slug, requestId } = await params;
  if (!isUuid(requestId)) {
    return NextResponse.json({ error: "El pedido no es válido." }, { status: 400 });
  }
  if (!(await enforceRateLimit(`manage-request:${slug}:${clientIp(request)}`, 300))) {
    return NextResponse.json({ error: "Demasiados cambios seguidos. Espera un momento." }, { status: 429 });
  }
  const access = await resolveManagedEvent(slug, request);
  if (!access.event) return access.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("song_requests")
    .delete()
    .eq("id", requestId)
    .eq("event_id", access.event.id)
    .select("id")
    .maybeSingle();
  if (error) {
    logServerError("requests.delete", "Could not delete request", error, { slug, requestId });
    return NextResponse.json({ error: "No se pudo eliminar el pedido." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "No encontramos este pedido." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
