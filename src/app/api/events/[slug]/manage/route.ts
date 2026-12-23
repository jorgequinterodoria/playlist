import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEventManager } from "@/lib/server/event-access";
import { clientIp, hashSecret } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { logServerError } from "@/lib/server/logger";
import { EVENT_PUBLIC_COLUMNS } from "@/lib/server/event-data";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await enforceRateLimit(`manage-event:${slug}:${clientIp(request)}`, 120))) {
    return NextResponse.json({ error: "Demasiados cambios seguidos. Espera un momento." }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: event, error: eventError } = await admin
    .from("events")
    .select("id, is_paused, owner_id")
    .eq("slug", slug)
    .maybeSingle();
  if (eventError) {
    logServerError("events.manage.lookup", "Could not load event", eventError, { slug });
    return NextResponse.json({ error: "No se pudo cargar el evento." }, { status: 500 });
  }
  if (!event) return NextResponse.json({ error: "No encontramos este evento." }, { status: 404 });
  if (!(await isEventManager(event, request))) {
    return NextResponse.json({ error: "Acceso de anfitrión no válido." }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  if (input.action === "update-settings") {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const requestLimit = Number(input.requestLimit);
    const startsAtInput = input.startsAt;
    const startsAt = typeof startsAtInput === "string" && startsAtInput.trim() ? startsAtInput.trim() : null;
    const approvalMode = input.approvalMode;
    const pinRequired = input.pinRequired;
    const pin = typeof input.pin === "string" ? input.pin.trim() : "";

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json({ error: "El nombre debe tener entre 2 y 100 caracteres." }, { status: 400 });
    }
    if (!Number.isInteger(requestLimit) || requestLimit < 1 || requestLimit > 20) {
      return NextResponse.json({ error: "El límite debe estar entre 1 y 20 canciones." }, { status: 400 });
    }
    if (typeof approvalMode !== "boolean" || typeof pinRequired !== "boolean") {
      return NextResponse.json({ error: "Revisa los ajustes del evento." }, { status: 400 });
    }
    if (startsAtInput !== null && startsAtInput !== undefined && typeof startsAtInput !== "string") {
      return NextResponse.json({ error: "La fecha del evento no es válida." }, { status: 400 });
    }
    if (startsAt && Number.isNaN(Date.parse(startsAt))) {
      return NextResponse.json({ error: "La fecha del evento no es válida." }, { status: 400 });
    }
    if (pinRequired && pin && (pin.length < 4 || pin.length > 12)) {
      return NextResponse.json({ error: "El PIN debe tener entre 4 y 12 caracteres." }, { status: 400 });
    }
    if (pinRequired && pin && (!process.env.APP_SECRET || process.env.APP_SECRET.length < 32)) {
      return NextResponse.json({ error: "Configura APP_SECRET con al menos 32 caracteres." }, { status: 500 });
    }

    const { error } = await admin.rpc("update_event_settings", {
      p_event_id: event.id,
      p_name: name,
      p_starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      p_request_limit: requestLimit,
      p_approval_mode: approvalMode,
      p_pin_required: pinRequired,
      p_pin_hash: pinRequired && pin ? hashSecret(pin) : null,
    });
    if (error?.message.includes("PIN_REQUIRED")) {
      return NextResponse.json({ error: "Escribe un PIN para activar la protección del evento." }, { status: 400 });
    }
    if (error) {
      logServerError("events.settings.update", "Could not update event settings", error, { slug });
      return NextResponse.json({ error: "No se pudieron guardar los ajustes." }, { status: 500 });
    }

    const { data: updatedEvent, error: loadError } = await admin
      .from("events")
      .select(EVENT_PUBLIC_COLUMNS)
      .eq("id", event.id)
      .single();
    if (loadError || !updatedEvent) {
      logServerError("events.settings.reload", "Could not reload event settings", loadError, { slug });
      return NextResponse.json({ error: "Los ajustes se guardaron, pero no se pudieron volver a cargar." }, { status: 500 });
    }
    return NextResponse.json({ event: updatedEvent });
  }

  if (input.action === "pause") {
    const isPaused = typeof input.isPaused === "boolean" ? input.isPaused : !event.is_paused;
    const { error } = await admin.from("events").update({ is_paused: isPaused }).eq("id", event.id);
    if (error) {
      logServerError("events.pause", "Could not update event pause state", error, { slug });
      return NextResponse.json({ error: "No se pudo actualizar el evento." }, { status: 500 });
    }
    return NextResponse.json({ isPaused });
  }
  if (input.action === "clear-history") {
    const { error } = await admin
      .from("song_requests")
      .delete()
      .eq("event_id", event.id)
      .in("status", ["played", "rejected"]);
    if (error) {
      logServerError("events.history.clear", "Could not clear event history", error, { slug });
      return NextResponse.json({ error: "No se pudo limpiar el historial." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
}
