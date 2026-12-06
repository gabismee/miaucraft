/** A song found in the public music catalogue, with its short preview. */
export type Song = { id: number; title: string; artist: string; previewUrl: string; artworkUrl: string };

/** The free preview of a song lasts about this long. */
export const PREVIEW_SECONDS = 30;
/** The shortest excerpt a profile may play. */
export const MUSIC_MIN_LENGTH = 5;

/** Keeps an excerpt inside the preview: at least 5 s long and never past its end. */
export function clampExcerpt(start: number, end: number, duration = PREVIEW_SECONDS): { start: number; length: number } {
  const total = Math.max(MUSIC_MIN_LENGTH, Math.floor(duration) || PREVIEW_SECONDS);
  const s = Math.min(total - MUSIC_MIN_LENGTH, Math.max(0, Math.round(start) || 0));
  const e = Math.min(total, Math.max(s + MUSIC_MIN_LENGTH, Math.round(end) || 0));
  return { start: s, length: e - s };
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
