import { describe, expect, it } from "vitest";
import { parseSongRequestInput } from "@/lib/song-request-input";

describe("parseSongRequestInput", () => {
  it("trims text fields and reads the explicit flag", () => {
    expect(
      parseSongRequestInput({
        title: "  Canción explícita  ",
        artist: " Artista ",
        note: " Dedicatoria ",
        requester: " Ana ",
        isExplicit: true,
      }),
    ).toEqual({
      title: "Canción explícita",
      artist: "Artista",
      note: "Dedicatoria",
      requester: "Ana",
      isExplicit: true,
    });
  });

  it("defaults songs without metadata to non-explicit", () => {
    expect(parseSongRequestInput({ title: "Canción manual", artist: "" })).toEqual({
      title: "Canción manual",
      artist: "",
      note: "",
      requester: "",
      isExplicit: false,
    });
  });

  it("rejects malformed bodies, missing titles, overlong fields and non-boolean explicit flags", () => {
    expect(parseSongRequestInput(null)).toBeNull();
    expect(parseSongRequestInput({ artist: "Artista" })).toBeNull();
    expect(parseSongRequestInput({ title: "x".repeat(121) })).toBeNull();
    expect(parseSongRequestInput({ title: "Canción", artist: "x".repeat(121) })).toBeNull();
    expect(parseSongRequestInput({ title: "Canción", note: "x".repeat(241) })).toBeNull();
    expect(parseSongRequestInput({ title: "Canción", requester: "x".repeat(41) })).toBeNull();
    expect(parseSongRequestInput({ title: "Canción", isExplicit: "true" })).toBeNull();
  });
});
