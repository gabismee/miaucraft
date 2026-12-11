import type { Song } from "./music";

type PickedSong = Song & { start: number; length: number };

/** A post needs at least one thing to show: text, a picture, a sticker, an audio or a song. */
export function postHasSomething(p: { letters: number; images: number; sticker: boolean; audio: boolean; music: boolean }): boolean {
  return p.letters > 0 || p.images > 0 || p.sticker || p.audio || p.music;
}

/** How the song of a post is stored (same columns as the song of a profile). */
export function songColumns(song: PickedSong | null) {
  return {
    music_youtube_id: song?.youtubeId ?? null,
    music_track_id: song && !song.youtubeId ? song.id : null,
    music_title: song?.title.slice(0, 200) ?? null,
    music_artist: song?.artist.slice(0, 200) ?? null,
    music_preview_url: song && !song.youtubeId ? song.previewUrl : null,
    music_artwork_url: song && !song.youtubeId ? song.artworkUrl || null : null,
    music_start: song?.start ?? 0,
    music_length: song?.length ?? 30,
  };
}
