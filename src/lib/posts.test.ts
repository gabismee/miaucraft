import { describe, expect, it } from "vitest";
import { postHasSomething, songColumns } from "./posts";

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

  it("guarda a prévia buscada pelo nome e o trecho escolhido", () => {
    const cols = songColumns({
      id: 1440783617,
      title: "Cut To The Feeling",
      artist: "Carly Rae Jepsen",
      previewUrl: "https://audio-ssl.itunes.apple.com/preview.m4a",
      artworkUrl: "https://is1-ssl.mzstatic.com/cover.jpg",
      start: 7,
      length: 20,
    });
    expect(cols).toMatchObject({
      music_spotify_id: null,
      music_title: "Cut To The Feeling",
      music_artist: "Carly Rae Jepsen",
      music_youtube_id: null,
      music_track_id: 1440783617,
      music_preview_url: "https://audio-ssl.itunes.apple.com/preview.m4a",
      music_start: 7,
      music_length: 20,
    });
  });

  it("post sem música não guarda nada de música", () => {
    expect(songColumns(null)).toMatchObject({ music_spotify_id: null, music_youtube_id: null, music_track_id: null, music_title: null });
  });
});
