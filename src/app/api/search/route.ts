import { NextResponse } from "next/server";
import { clientIp } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { attachDeviceCookie, resolveDevice } from "@/lib/server/device";
import { logServerError, logServerWarn } from "@/lib/server/logger";

export async function GET(request: Request) {
  const identity = resolveDevice(request);
  const reply = (body: unknown, init?: ResponseInit) =>
    attachDeviceCookie(NextResponse.json(body, init), identity);
  const ip = clientIp(request);
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120);
  if (!query || query.length < 2) return reply({ tracks: [] });

  const [deviceAllowed, ipAllowed] = await Promise.all([
    enforceRateLimit(`search:device:${identity.deviceId}`, 30),
    enforceRateLimit(`search:ip:${ip}`, 300),
  ]);
  if (!deviceAllowed || !ipAllowed) {
    return reply({ error: "Demasiadas búsquedas. Espera un momento." }, { status: 429 });
  }

  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", query);
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", "8");
  url.searchParams.set("country", "US");
  try {
    const response = await fetch(url, { next: { revalidate: 60 } });
    if (!response.ok) {
      logServerWarn("search.itunes", "iTunes search failed", { status: response.status });
      return reply({ error: "La búsqueda de canciones no está disponible." }, { status: 502 });
    }
    const payload = (await response.json()) as {
      results?: Array<{
        trackId: number;
        trackName: string;
        artistName: string;
        collectionName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
      }>;
    };
    const tracks = (payload.results ?? []).map((track) => ({
      id: track.trackId,
      title: track.trackName,
      artist: track.artistName,
      album: track.collectionName ?? "",
      artwork: track.artworkUrl100 ?? "",
      preview: track.previewUrl ?? "",
    }));
    return reply({ tracks });
  } catch (error) {
    logServerError("search.itunes", "iTunes search request failed", error);
    return reply({ error: "No se pudo conectar con la búsqueda." }, { status: 502 });
  }
}
