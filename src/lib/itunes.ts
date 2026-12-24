export type ItunesApiTrack = {
  trackId: number;
  trackName: string;
  artistName: string;
  artistId?: number;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackExplicitness?: string;
};

export type SearchTrack = {
  id: number;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  preview: string;
  explicit: boolean;
};

function normalize(value: string | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function songKey(track: ItunesApiTrack) {
  return `${normalize(track.artistName)}|${normalize(track.trackName)}`;
}

function releaseKey(track: ItunesApiTrack) {
  return `${songKey(track)}|${normalize(track.collectionName)}`;
}

export function explicitLookupArtistIds(tracks: ItunesApiTrack[]) {
  const ids = new Set<number>();
  for (const track of tracks) {
    if (track.trackExplicitness === "cleaned" && typeof track.artistId === "number") {
      ids.add(track.artistId);
    }
  }
  return [...ids];
}

export function resolveExplicitTracks(tracks: ItunesApiTrack[], lookupTracks: ItunesApiTrack[]): ItunesApiTrack[] {
  const explicitByRelease = new Map<string, ItunesApiTrack>();
  const explicitBySong = new Map<string, ItunesApiTrack>();
  for (const candidate of lookupTracks) {
    if (candidate.trackExplicitness !== "explicit") continue;
    const release = releaseKey(candidate);
    if (!explicitByRelease.has(release)) explicitByRelease.set(release, candidate);
    const song = songKey(candidate);
    if (!explicitBySong.has(song)) explicitBySong.set(song, candidate);
  }
  const seen = new Set<number>();
  const resolved: ItunesApiTrack[] = [];
  for (const track of tracks) {
    const match =
      track.trackExplicitness === "cleaned"
        ? (explicitByRelease.get(releaseKey(track)) ?? explicitBySong.get(songKey(track)))
        : undefined;
    const next = match ? { ...track, ...match } : track;
    if (seen.has(next.trackId)) continue;
    seen.add(next.trackId);
    resolved.push(next);
  }
  return resolved;
}

export function mapItunesTrack(track: ItunesApiTrack): SearchTrack {
  return {
    id: track.trackId,
    title: track.trackName,
    artist: track.artistName,
    album: track.collectionName ?? "",
    artwork: track.artworkUrl100 ?? "",
    preview: track.previewUrl ?? "",
    explicit: track.trackExplicitness === "explicit",
  };
}
