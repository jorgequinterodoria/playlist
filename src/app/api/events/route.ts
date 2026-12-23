import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, createHostKey, hashSecret, slugify } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getAuthenticatedUser } from "@/lib/server/event-access";
import { logServerError } from "@/lib/server/logger";
import type { EventRecord } from "@/lib/types";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para ver tus eventos." }, { status: 401 });

  const admin = createAdminClient();
  const { data: events, error } = await admin
    .from("events")
    .select("id, name, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });
  if (error) {
    logServerError("events.list", "Could not list user events", error, { userId: user.id });
    return NextResponse.json({ error: "No se pudieron cargar tus eventos." }, { status: 500 });
  }
  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para crear un evento." }, { status: 401 });

  if (!(await enforceRateLimit(`create:${clientIp(request)}`, 5))) {
    return NextResponse.json({ error: "Demasiados intentos. Prueba en un minuto." }, { status: 429 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Datos del evento inválidos." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const requestedSlug = typeof input.slug === "string" ? input.slug.trim() : "";
  const baseSlug = slugify(requestedSlug || name);
  const pin = typeof input.pin === "string" ? input.pin.trim() : "";
  const requestLimit = Number(input.requestLimit);
  const startsAtInput = input.startsAt;
  let startsAtIso: string | null = null;

  if (name.length < 2 || name.length > 100 || !baseSlug) {
    return NextResponse.json({ error: "Añade un nombre de evento válido." }, { status: 400 });
  }
  if (!Number.isInteger(requestLimit) || requestLimit < 1 || requestLimit > 20) {
    return NextResponse.json({ error: "El límite debe estar entre 1 y 20." }, { status: 400 });
  }
  if (pin && (pin.length < 4 || pin.length > 12)) {
    return NextResponse.json({ error: "El PIN debe tener entre 4 y 12 caracteres." }, { status: 400 });
  }
  if (startsAtInput !== null && startsAtInput !== undefined && typeof startsAtInput !== "string") {
    return NextResponse.json({ error: "La fecha del evento no es válida." }, { status: 400 });
  }
  if (typeof startsAtInput === "string" && startsAtInput.trim()) {
    const parsed = new Date(startsAtInput);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ error: "La fecha del evento no es válida." }, { status: 400 });
    }
    startsAtIso = parsed.toISOString();
  }
  if (input.approvalMode !== undefined && typeof input.approvalMode !== "boolean") {
    return NextResponse.json({ error: "Revisa los ajustes del evento." }, { status: 400 });
  }
  const approvalMode = input.approvalMode !== false;
  if (!process.env.APP_SECRET || process.env.APP_SECRET.length < 32) {
    return NextResponse.json({ error: "Configura APP_SECRET con al menos 32 caracteres." }, { status: 500 });
  }

  const admin = createAdminClient();
  const hostKey = createHostKey();
  const hostKeyHash = hashSecret(hostKey);
  const pinHash = pin ? hashSecret(pin) : null;

  let createdEvent: EventRecord | null = null;
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    const slug = attempt === 1 ? baseSlug : `${baseSlug}-${attempt}`;
    const { data, error } = await admin.rpc("create_event", {
      p_name: name,
      p_slug: slug,
      p_starts_at: startsAtIso,
      p_request_limit: requestLimit,
      p_approval_mode: approvalMode,
      p_pin_required: Boolean(pin),
      p_pin_hash: pinHash,
      p_host_key_hash: hostKeyHash,
      p_owner_id: user.id,
    });
    if (!error && data) {
      createdEvent = data as EventRecord;
      break;
    }
    if (error?.code === "23505") continue;
    logServerError("events.create", "Could not create event", error, { userId: user.id });
    return NextResponse.json({ error: "No se pudo crear el evento." }, { status: 500 });
  }

  if (!createdEvent) {
    return NextResponse.json(
      { error: "No se encontró un enlace disponible para ese nombre. Prueba con otro." },
      { status: 409 },
    );
  }

  const { id, name: eventName, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at } =
    createdEvent;
  return NextResponse.json(
    {
      event: { id, name: eventName, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at },
      hostKey,
    },
    { status: 201 },
  );
}
