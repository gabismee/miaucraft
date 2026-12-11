import type { SpotifyTrack } from "./spotify";

/** A post needs at least one thing to show: text, a picture, a sticker, an audio or a song. */
export function postHasSomething(p: { letters: number; images: number; sticker: boolean; audio: boolean; music: boolean }): boolean {
  return p.letters > 0 || p.images > 0 || p.sticker || p.audio || p.music;
}

/** How a post's Spotify track is stored; playback stays in Spotify's official player. */
export function spotifyColumns(track: SpotifyTrack | null) {
  return {
    music_spotify_id: track?.id ?? null,
    music_youtube_id: null,
    music_track_id: null,
    music_title: track?.title.slice(0, 200) ?? null,
    music_artist: null,
    music_preview_url: null,
    music_artwork_url: null,
    music_start: 0,
    music_length: 30,
  };
}
