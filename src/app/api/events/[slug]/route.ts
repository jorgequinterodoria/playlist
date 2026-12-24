import { NextResponse } from "next/server";
import type { EventResponse } from "@/lib/types";
import { isEventManager } from "@/lib/server/event-access";
import { attachDeviceCookie, resolveDevice } from "@/lib/server/device";
import {
  isValidHistoryTimestamp,
  loadEventBySlug,
  loadEventRequests,
  toPublicEvent,
} from "@/lib/server/event-data";
import { logServerError } from "@/lib/server/logger";
import { isUuid } from "@/lib/server/security";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const identity = resolveDevice(request);
  const reply = (body: unknown, init?: ResponseInit) =>
    attachDeviceCookie(NextResponse.json(body, init), identity);

  let event;
  try {
    event = await loadEventBySlug(slug, { publicOnly: true });
  } catch (error) {
    logServerError("events.get", "Could not load event", error, { slug });
    return reply({ error: "No se pudo cargar el evento." }, { status: 500 });
  }
  if (!event) return reply({ error: "No encontramos este evento." }, { status: 404 });

  const url = new URL(request.url);
  const historyBeforeRaw = url.searchParams.get("historyBefore");
  const historyBeforeIdRaw = url.searchParams.get("historyBeforeId");
  let historyBefore: string | null = null;
  let historyBeforeId: string | null = null;
  if (historyBeforeRaw) {
    if (!isValidHistoryTimestamp(historyBeforeRaw)) {
      return reply({ error: "La paginación del historial no es válida." }, { status: 400 });
    }
    historyBefore = historyBeforeRaw;
  }
  if (historyBeforeIdRaw) {
    if (!historyBefore || !isUuid(historyBeforeIdRaw)) {
      return reply({ error: "La paginación del historial no es válida." }, { status: 400 });
    }
    historyBeforeId = historyBeforeIdRaw;
  }

  const isHost = await isEventManager(event, request);
  try {
    const loaded = await loadEventRequests(event.id, { includePending: isHost, historyBefore, historyBeforeId });
    const payload: EventResponse = {
      event: toPublicEvent(event),
      requests: loaded.requests,
      historyHasMore: loaded.historyHasMore,
      historyNextBefore: loaded.historyNextBefore,
      historyNextBeforeId: loaded.historyNextBeforeId,
    };
    return reply(payload);
  } catch (error) {
    logServerError("events.requests.list", "Could not load requests", error, { slug });
    return reply({ error: "No se pudieron cargar las canciones." }, { status: 500 });
  }
}
