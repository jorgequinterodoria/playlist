import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length < 2) return NextResponse.json({ tracks: [] });
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", query);
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", "8");
  url.searchParams.set("country", "US");
  try {
    const response = await fetch(url, { next: { revalidate: 60 } });
    if (!response.ok) {
      console.error("iTunes search failed with status:", response.status);
      return NextResponse.json({ error: "La búsqueda de canciones no está disponible." }, { status: 502 });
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
    return NextResponse.json({ tracks });
  } catch (error) {
    console.error("iTunes search request failed:", error);
    return NextResponse.json({ error: "No se pudo conectar con la búsqueda." }, { status: 502 });
  }
}
