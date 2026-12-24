import { describe, expect, it } from "vitest";
import { mapItunesTrack } from "@/lib/itunes";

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
