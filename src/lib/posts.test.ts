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

  it("guarda a música do YouTube com o trecho escolhido", () => {
    const cols = songColumns({ id: 0, title: "Sweden", artist: "C418", previewUrl: "", artworkUrl: "x", youtubeId: "aBlsrtxuwss", start: 12, length: 30 });
    expect(cols).toMatchObject({ music_youtube_id: "aBlsrtxuwss", music_track_id: null, music_preview_url: null, music_start: 12, music_length: 30 });
  });

  it("post sem música não guarda nada de música", () => {
    expect(songColumns(null)).toMatchObject({ music_youtube_id: null, music_track_id: null, music_title: null });
  });
});
