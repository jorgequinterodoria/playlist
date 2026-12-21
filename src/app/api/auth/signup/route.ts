import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/server/rate-limit";

export async function POST(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!enforceRateLimit(`signup:${forwardedFor}`, 5)) {
    return NextResponse.json({ error: "Demasiados intentos. Prueba en un minuto." }, { status: 429 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Datos de registro inválidos." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!email || email.length > 254 || !email.includes("@")) {
    return NextResponse.json({ error: "Escribe un correo electrónico válido." }, { status: 400 });
  }
  if (password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: "La contraseña debe tener entre 8 y 128 caracteres." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) {
    console.error("Could not create confirmed DJ account:", error.message);
    return NextResponse.json(
      { error: "No se pudo crear la cuenta. Comprueba el correo o inicia sesión si ya tienes una." },
      { status: error.code === "email_exists" ? 409 : 400 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
