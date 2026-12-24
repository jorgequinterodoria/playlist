export type SongRequestInput = {
  title: string;
  artist: string;
  note: string;
  requester: string;
  isExplicit: boolean;
};

export function parseSongRequestInput(body: unknown): SongRequestInput | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const artist = typeof input.artist === "string" ? input.artist.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const requester = typeof input.requester === "string" ? input.requester.trim() : "";
  if (!title || title.length > 120 || artist.length > 120 || note.length > 240 || requester.length > 40) {
    return null;
  }
  if (input.isExplicit !== undefined && typeof input.isExplicit !== "boolean") return null;
  return {
    title,
    artist,
    note,
    requester,
    isExplicit: input.isExplicit === true,
  };
}
