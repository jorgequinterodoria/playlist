import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEventHost, requestHostKey } from "@/lib/server/security";
import type { RequestStatus } from "@/lib/types";

const statuses: RequestStatus[] = ["pending", "approved", "playing", "played", "rejected"];

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; requestId: string }> }) {
  const { slug, requestId } = await params;
  if (!(await isEventHost(slug, requestHostKey(request)))) {
    return NextResponse.json({ error: "Acceso de anfitrión no válido." }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const status = body && typeof body === "object" ? (body as Record<string, unknown>).status : null;
  if (typeof status !== "string" || !statuses.includes(status as RequestStatus)) {
    return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("id").eq("slug", slug).single();
  const { data, error } = await admin
    .from("song_requests")
    .update({ status })
    .eq("id", requestId)
    .eq("event_id", event?.id ?? "")
    .select("id, event_id, title, artist, note, requester, status, vote_count, created_at, updated_at")
    .maybeSingle();
  if (error) {
    console.error("Could not update request:", error.message);
    return NextResponse.json({ error: "No se pudo actualizar el pedido." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "No encontramos este pedido." }, { status: 404 });
  return NextResponse.json({ request: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; requestId: string }> }) {
  const { slug, requestId } = await params;
  if (!(await isEventHost(slug, requestHostKey(request)))) {
    return NextResponse.json({ error: "Acceso de anfitrión no válido." }, { status: 401 });
  }
  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("id").eq("slug", slug).single();
  const { error } = await admin
    .from("song_requests")
    .delete()
    .eq("id", requestId)
    .eq("event_id", event?.id ?? "");
  if (error) {
    console.error("Could not delete request:", error.message);
    return NextResponse.json({ error: "No se pudo eliminar el pedido." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
