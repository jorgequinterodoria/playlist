import { NextResponse } from "next/server";
import { clientIp } from "@/lib/server/security";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { attachDeviceCookie, resolveDevice } from "@/lib/server/device";
import { logServerError, logServerWarn } from "@/lib/server/logger";
import { explicitLookupArtistIds, mapItunesTrack, resolveExplicitTracks, type ItunesApiTrack } from "@/lib/itunes";

async function lookupExplicitTracks(artistIds: number[]) {
  const lookupUrl = new URL("https://itunes.apple.com/lookup");
  lookupUrl.searchParams.set("id", artistIds.join(","));
  lookupUrl.searchParams.set("entity", "song");
  lookupUrl.searchParams.set("limit", "200");
  lookupUrl.searchParams.set("country", "US");
  const response = await fetch(lookupUrl, { next: { revalidate: 3600 } });
  if (!response.ok) {
    logServerWarn("search.itunes.lookup", "iTunes lookup failed", { status: response.status });
    return [];
  }
  const payload = (await response.json()) as { results?: ItunesApiTrack[] };
  return payload.results ?? [];
}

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
    const payload = (await response.json()) as { results?: ItunesApiTrack[] };
    let results = payload.results ?? [];
    const artistIds = explicitLookupArtistIds(results);
    if (artistIds.length > 0) {
      try {
        const lookupTracks = await lookupExplicitTracks(artistIds);
        results = resolveExplicitTracks(results, lookupTracks);
      } catch (error) {
        logServerWarn("search.itunes.lookup", "iTunes lookup request failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    const tracks = results.map(mapItunesTrack);
    return reply({ tracks });
  } catch (error) {
    logServerError("search.itunes", "iTunes search request failed", error);
    return reply({ error: "No se pudo conectar con la búsqueda." }, { status: 502 });
  }
}
