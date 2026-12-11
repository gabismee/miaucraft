import { describe, expect, it } from "vitest";
import { parseSpotifyTrackId, spotifyEmbedUrl } from "./spotify";

const id = "11dFghVXANMlKmJXsNCbNl";

describe("Spotify", () => {
  it("aceita link, link internacional, URI e id de faixa", () => {
    expect(parseSpotifyTrackId(`https://open.spotify.com/track/${id}?si=abc`)).toBe(id);
    expect(parseSpotifyTrackId(`https://open.spotify.com/intl-pt/track/${id}`)).toBe(id);
    expect(parseSpotifyTrackId(`spotify:track:${id}`)).toBe(id);
    expect(parseSpotifyTrackId(id)).toBe(id);
  });

  it("recusa YouTube, álbum e endereço inválido", () => {
    expect(parseSpotifyTrackId("https://www.youtube.com/watch?v=aBlsrtxuwss")).toBeNull();
    expect(parseSpotifyTrackId(`https://open.spotify.com/album/${id}`)).toBeNull();
    expect(parseSpotifyTrackId("não é um link")).toBeNull();
  });

  it("usa somente o player oficial da faixa", () => {
    expect(spotifyEmbedUrl(id)).toBe(`https://open.spotify.com/embed/track/${id}?utm_source=oembed`);
  });
});
