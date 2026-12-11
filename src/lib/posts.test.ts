import { describe, expect, it } from "vitest";
import { postHasSomething, spotifyColumns } from "./posts";

const empty = { letters: 0, images: 0, sticker: false, audio: false, music: false };

describe("posts", () => {
  it("um post vazio não pode ser publicado", () => {
    expect(postHasSomething(empty)).toBe(false);
  });

  it("um post pode ter só sticker, só áudio ou só música", () => {
    expect(postHasSomething({ ...empty, sticker: true })).toBe(true);
    expect(postHasSomething({ ...empty, audio: true })).toBe(true);
    expect(postHasSomething({ ...empty, music: true })).toBe(true);
  });

  it("guarda uma faixa do Spotify sem YouTube nem escolha de trecho", () => {
    const cols = spotifyColumns({ id: "11dFghVXANMlKmJXsNCbNl", title: "Cut To The Feeling" });
    expect(cols).toMatchObject({
      music_spotify_id: "11dFghVXANMlKmJXsNCbNl",
      music_title: "Cut To The Feeling",
      music_youtube_id: null,
      music_track_id: null,
      music_preview_url: null,
      music_start: 0,
      music_length: 30,
    });
  });

  it("post sem música não guarda nada de música", () => {
    expect(spotifyColumns(null)).toMatchObject({ music_spotify_id: null, music_youtube_id: null, music_track_id: null, music_title: null });
  });
});
