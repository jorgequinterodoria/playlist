import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/event-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { logServerError } from "@/lib/server/logger";

const emptyProfile = { artistName: "", instagram: "", facebook: "" };

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para ver tu perfil." }, { status: 401 });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("dj_profiles")
    .select("artist_name, instagram, facebook")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    logServerError("profile.load", "Could not load DJ profile", error, { userId: user.id });
    return NextResponse.json({ error: "No se pudo cargar tu perfil." }, { status: 500 });
  }

  return NextResponse.json({
    profile: data
      ? {
          artistName: data.artist_name ?? "",
          instagram: data.instagram ?? "",
          facebook: data.facebook ?? "",
        }
      : emptyProfile,
  });
}

export async function PUT(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para guardar tu perfil." }, { status: 401 });
  if (!(await enforceRateLimit(`profile:${user.id}`, 30))) {
    return NextResponse.json({ error: "Demasiados intentos. Prueba en un minuto." }, { status: 429 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Datos del perfil inválidos." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const artistName = typeof input.artistName === "string" ? input.artistName.trim().replace(/\s+/g, " ") : null;
  const instagram = typeof input.instagram === "string" ? input.instagram.trim().replace(/\s+/g, " ") : null;
  const facebook = typeof input.facebook === "string" ? input.facebook.trim().replace(/\s+/g, " ") : null;
  if (artistName === null || instagram === null || facebook === null) {
    return NextResponse.json({ error: "Completa los campos del perfil con texto válido." }, { status: 400 });
  }
  if (artistName.length > 60 || instagram.length > 120 || facebook.length > 120) {
    return NextResponse.json({ error: "Uno de los campos supera el máximo de caracteres." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("dj_profiles")
    .upsert({
      user_id: user.id,
      artist_name: artistName || null,
      instagram: instagram || null,
      facebook: facebook || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" })
    .select("artist_name, instagram, facebook")
    .single();
  if (error) {
    logServerError("profile.save", "Could not save DJ profile", error, { userId: user.id });
    return NextResponse.json({ error: "No se pudo guardar tu perfil." }, { status: 500 });
  }

  return NextResponse.json({
    profile: {
      artistName: data.artist_name ?? "",
      instagram: data.instagram ?? "",
      facebook: data.facebook ?? "",
    },
  });
}
