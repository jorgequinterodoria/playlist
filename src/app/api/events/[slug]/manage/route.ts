import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEventHost, requestHostKey } from "@/lib/server/security";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await isEventHost(slug, requestHostKey(request)))) {
    return NextResponse.json({ error: "Acceso de anfitrión no válido." }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("id, is_paused").eq("slug", slug).single();
  if (!event) return NextResponse.json({ error: "No encontramos este evento." }, { status: 404 });

  if (input.action === "pause") {
    const isPaused = typeof input.isPaused === "boolean" ? input.isPaused : !event.is_paused;
    const { error } = await admin.from("events").update({ is_paused: isPaused }).eq("id", event.id);
    if (error) {
      console.error("Could not update event pause state:", error.message);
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
      console.error("Could not clear event history:", error.message);
      return NextResponse.json({ error: "No se pudo limpiar el historial." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
}
