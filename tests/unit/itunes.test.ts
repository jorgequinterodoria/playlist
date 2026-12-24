import { describe, expect, it } from "vitest";
import { explicitLookupArtistIds, mapItunesTrack, resolveExplicitTracks } from "@/lib/itunes";

const baseTrack = {
  trackId: 42,
  trackName: "Canción",
  artistName: "Artista",
  collectionName: "Álbum",
  artworkUrl100: "https://example.com/art.jpg",
  previewUrl: "https://example.com/preview.m4a",
  trackExplicitness: "explicit",
};

describe("mapItunesTrack", () => {
  it("maps iTunes fields and detects explicit tracks from trackExplicitness", () => {
    expect(mapItunesTrack(baseTrack)).toEqual({
      id: 42,
      title: "Canción",
      artist: "Artista",
      album: "Álbum",
      artwork: "https://example.com/art.jpg",
      preview: "https://example.com/preview.m4a",
      explicit: true,
    });
    expect(mapItunesTrack({ ...baseTrack, trackExplicitness: "cleaned" }).explicit).toBe(false);
    expect(mapItunesTrack({ ...baseTrack, trackExplicitness: "notExplicit" }).explicit).toBe(false);
  });

  it("defaults missing optional fields and missing explicitness to false", () => {
    expect(
      mapItunesTrack({
        trackId: 7,
        trackName: "Manual",
        artistName: "Sin álbum",
      }),
    ).toEqual({
      id: 7,
      title: "Manual",
      artist: "Sin álbum",
      album: "",
      artwork: "",
      preview: "",
      explicit: false,
    });
  });
});

describe("explicitLookupArtistIds", () => {
  it("requests lookup only for cleaned tracks with an artistId, deduplicated", () => {
    expect(
      explicitLookupArtistIds([
        { ...baseTrack, trackId: 1, trackExplicitness: "cleaned", artistId: 10 },
        { ...baseTrack, trackId: 2, trackExplicitness: "cleaned", artistId: 10 },
        { ...baseTrack, trackId: 3, trackExplicitness: "cleaned", artistId: 20 },
        { ...baseTrack, trackId: 4, trackExplicitness: "notExplicit", artistId: 30 },
        { ...baseTrack, trackId: 5, trackExplicitness: "explicit", artistId: 40 },
        { ...baseTrack, trackId: 6, trackExplicitness: "cleaned" },
      ]),
    ).toEqual([10, 20]);
  });
});

describe("resolveExplicitTracks", () => {
  const cleanTrack = {
    trackId: 1781353929,
    trackName: "Not Like Us",
    artistName: "Kendrick Lamar",
    artistId: 368183298,
    collectionName: "Not Like Us - Single",
    artworkUrl100: "https://example.com/clean.jpg",
    previewUrl: "https://example.com/clean.m4a",
    trackExplicitness: "cleaned",
  };
  const explicitTrack = {
    trackId: 1744776167,
    trackName: "Not Like Us",
    artistName: "Kendrick Lamar",
    artistId: 368183298,
    collectionName: "Not Like Us - Single",
    artworkUrl100: "https://example.com/explicit.jpg",
    previewUrl: "https://example.com/explicit.m4a",
    trackExplicitness: "explicit",
  };
  const explicitElsewhere = {
    ...explicitTrack,
    trackId: 999,
    collectionName: "AM I THE DRAMA?",
    previewUrl: "https://example.com/explicit-album.m4a",
  };
  const otherArtistExplicit = { ...explicitTrack, trackId: 777, artistName: "Otro Artista" };
  const otherSongExplicit = { ...explicitTrack, trackId: 888, trackName: "Otra Canción" };

  it("replaces a cleaned search result with its explicit version from lookup", () => {
    const [resolved] = resolveExplicitTracks([cleanTrack], [explicitTrack, cleanTrack]);
    expect(resolved).toEqual(explicitTrack);
    expect(mapItunesTrack(resolved).explicit).toBe(true);
    expect(mapItunesTrack(resolved).preview).toBe("https://example.com/explicit.m4a");
  });

  it("uses an explicit version from another release by the same artist when the release differs", () => {
    const [resolved] = resolveExplicitTracks([cleanTrack], [explicitElsewhere]);
    expect(resolved.trackId).toBe(999);
    expect(mapItunesTrack(resolved).explicit).toBe(true);
  });

  it("keeps the original track when no matching explicit version exists", () => {
    expect(resolveExplicitTracks([cleanTrack], [otherArtistExplicit, otherSongExplicit, cleanTrack])).toEqual([
      cleanTrack,
    ]);
  });

  it("does not mark notExplicit or already explicit tracks as changed", () => {
    const notExplicit = { ...cleanTrack, trackExplicitness: "notExplicit" };
    expect(resolveExplicitTracks([notExplicit], [explicitTrack])).toEqual([notExplicit]);
    expect(resolveExplicitTracks([explicitTrack], [explicitTrack])).toEqual([explicitTrack]);
  });

  it("removes duplicate results that resolve to the same explicit track", () => {
    const secondCleanRelease = { ...cleanTrack, trackId: 1781353999, collectionName: "AM I THE DRAMA?" };
    expect(resolveExplicitTracks([cleanTrack, secondCleanRelease], [explicitTrack])).toEqual([explicitTrack]);
  });
});
