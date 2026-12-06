/** A song found in the public music catalogue, with its short preview. */
export type Song = { id: number; title: string; artist: string; previewUrl: string; artworkUrl: string };

/** The preview lasts about 30 s; the chosen excerpt may start anywhere up to this second. */
export const MUSIC_MAX_START = 25;

export const clampStart = (seconds: number) => Math.min(MUSIC_MAX_START, Math.max(0, Math.round(seconds) || 0));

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
