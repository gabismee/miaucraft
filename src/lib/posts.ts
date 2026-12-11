import type { Song } from "./music";

/** A post needs at least one thing to show: text, a picture, a sticker, an audio or a song. */
export function postHasSomething(p: { letters: number; images: number; sticker: boolean; audio: boolean; music: boolean }): boolean {
  return p.letters > 0 || p.images > 0 || p.sticker || p.audio || p.music;
}

type PostSong = Song & { start: number; length: number };

/** Stores a catalogue preview and its chosen excerpt, played by the same card as profile music. */
export function songColumns(song: PostSong | null) {
  const preview = song && !song.youtubeId ? song : null;
  return {
    music_spotify_id: null,
    music_youtube_id: null,
    music_track_id: preview?.id ?? null,
    music_title: preview?.title.slice(0, 200) ?? null,
    music_artist: preview?.artist.slice(0, 200) ?? null,
    music_preview_url: preview?.previewUrl ?? null,
    music_artwork_url: preview?.artworkUrl || null,
    music_start: preview?.start ?? 0,
    music_length: preview?.length ?? 30,
  };
}
