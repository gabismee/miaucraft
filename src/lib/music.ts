/** A song found in the public music catalogue, with its short preview. */
export type Song = {
  id: number;
  title: string;
  artist: string;
  previewUrl: string;
  artworkUrl: string;
  /** Set when the song is a YouTube video (the whole song) instead of a catalogue preview. */
  youtubeId?: string;
};

/** The free preview of a song lasts about this long. */
export const PREVIEW_SECONDS = 30;
/** The shortest excerpt a profile may play. */
export const MUSIC_MIN_LENGTH = 5;

/** The longest excerpt a profile may play, however long the song is. */
export const MUSIC_MAX_LENGTH = 30;

/**
 * Keeps an excerpt inside the song: between 5 s and 30 s long and never past its end.
 * `previous` tells which handle moved, so the other one follows when the excerpt would pass 30 s.
 */
export function clampExcerpt(
  start: number,
  end: number,
  duration = PREVIEW_SECONDS,
  previous?: { start: number; length: number },
): { start: number; length: number } {
  const total = Math.max(MUSIC_MIN_LENGTH, Math.floor(duration) || PREVIEW_SECONDS);
  let s = Math.min(total - MUSIC_MIN_LENGTH, Math.max(0, Math.round(start) || 0));
  let e = Math.min(total, Math.max(s + MUSIC_MIN_LENGTH, Math.round(end) || 0));
  if (e - s > MUSIC_MAX_LENGTH) {
    const endMoved = !!previous && s === previous.start;
    if (endMoved) s = e - MUSIC_MAX_LENGTH;
    else e = s + MUSIC_MAX_LENGTH;
  }
  return { start: s, length: e - s };
}

/** The video id inside a YouTube address (watch, youtu.be, shorts, embed, music.youtube.com). */
export function parseYoutubeId(input: string): string | null {
  const text = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = url.pathname.split("/");
    id = parts[1] === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(parts[1] ?? "") ? parts[2] : null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Name and channel of a YouTube video, from YouTube's public card service. */
export async function youtubeSong(id: string): Promise<Song> {
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
  if (!res.ok) throw new Error("Não encontrei esse vídeo. Confira o link (ele precisa ser público).");
  const json = (await res.json()) as { title?: string; author_name?: string };
  return { id: 0, title: json.title ?? "Música do YouTube", artist: json.author_name ?? "", previewUrl: "", artworkUrl: youtubeThumb(id), youtubeId: id };
}

/** Seconds as "0:07". */
export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

type Raw = { trackId?: number; trackName?: string; artistName?: string; previewUrl?: string; artworkUrl100?: string };

const toSong = (r: Raw): Song[] =>
  r.trackId && r.trackName && r.previewUrl
    ? [{ id: r.trackId, title: r.trackName, artist: r.artistName ?? "", previewUrl: r.previewUrl, artworkUrl: r.artworkUrl100 ?? "" }]
    : [];

async function catalogue(path: string): Promise<Song[]> {
  const res = await fetch(`https://itunes.apple.com/${path}`);
  if (!res.ok) throw new Error("Não foi possível buscar músicas agora. Tente de novo.");
  const json = (await res.json()) as { results?: Raw[] };
  return (json.results ?? []).flatMap(toSong);
}

export const searchSongs = (term: string) =>
  catalogue(`search?term=${encodeURIComponent(term.trim())}&media=music&entity=song&limit=8&country=BR`);

/** Fresh data of one song (preview addresses can change over time). */
export const lookupSong = async (id: number) => (await catalogue(`lookup?id=${id}&country=BR`))[0] ?? null;
