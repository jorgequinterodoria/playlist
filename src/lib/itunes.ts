export type ItunesApiTrack = {
  trackId: number;
  trackName: string;
  artistName: string;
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
