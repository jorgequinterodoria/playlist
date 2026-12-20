import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createHostKey, hashSecret, slugify } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";

export async function POST(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!enforceRateLimit(`create:${forwardedFor}`, 5)) {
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
  const startsAt = typeof input.startsAt === "string" && input.startsAt ? input.startsAt : null;
  if (name.length < 2 || name.length > 100 || !baseSlug) {
    return NextResponse.json({ error: "Añade un nombre de evento válido." }, { status: 400 });
  }
  if (!Number.isInteger(requestLimit) || requestLimit < 1 || requestLimit > 20) {
    return NextResponse.json({ error: "El límite debe estar entre 1 y 20." }, { status: 400 });
  }
  if (pin && (pin.length < 4 || pin.length > 12)) {
    return NextResponse.json({ error: "El PIN debe tener entre 4 y 12 caracteres." }, { status: 400 });
  }
  if (!process.env.APP_SECRET || process.env.APP_SECRET.length < 32) {
    return NextResponse.json({ error: "Configura APP_SECRET con al menos 32 caracteres." }, { status: 500 });
  }

  const admin = createAdminClient();
  const hostKey = createHostKey();
  let slug = baseSlug;
  for (let suffix = 2; suffix <= 5; suffix += 1) {
    const { data: existing } = await admin.from("events").select("id").eq("slug", slug).maybeSingle();
    if (!existing) break;
    slug = `${baseSlug}-${suffix}`;
  }
  const { data: event, error: eventError } = await admin
    .from("events")
    .insert({
      name,
      slug,
      starts_at: startsAt,
      request_limit: requestLimit,
      approval_mode: input.approvalMode !== false,
      pin_required: Boolean(pin),
    })
    .select("id, name, starts_at, slug, request_limit, approval_mode, is_paused, is_public, pin_required, created_at")
    .single();
  if (eventError || !event) {
    console.error("Could not create event:", eventError?.message);
    return NextResponse.json({ error: "No se pudo crear el evento." }, { status: 500 });
  }
  const { error: secretError } = await admin.from("event_secrets").insert({
    event_id: event.id,
    host_key_hash: hashSecret(hostKey),
    pin_hash: pin ? hashSecret(pin) : null,
  });
  if (secretError) {
    await admin.from("events").delete().eq("id", event.id);
    console.error("Could not create event credentials:", secretError.message);
    return NextResponse.json({ error: "No se pudo proteger el evento." }, { status: 500 });
  }
  return NextResponse.json({ event, hostKey }, { status: 201 });
}
