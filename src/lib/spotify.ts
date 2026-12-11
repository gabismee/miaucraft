/** A track chosen for a post and played through Spotify's official embed. */
export type SpotifyTrack = {
  id: string;
  title: string;
};

const TRACK_ID = /^[A-Za-z0-9]{22}$/;

/** Reads a track id from a Spotify link, URI or plain id. */
export function parseSpotifyTrackId(input: string): string | null {
  const text = input.trim();
  if (TRACK_ID.test(text)) return text;
  const uri = /^spotify:track:([A-Za-z0-9]{22})$/.exec(text);
  if (uri?.[1]) return uri[1];
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!["open.spotify.com", "play.spotify.com"].includes(url.hostname.replace(/^www\./, ""))) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    const index = parts.indexOf("track");
    const id = index >= 0 ? parts[index + 1] : null;
    return id && TRACK_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const spotifyEmbedUrl = (id: string) => `https://open.spotify.com/embed/track/${id}?utm_source=oembed`;

/** Gets the public track card; Spotify's oEmbed endpoint needs no account or key. */
export async function spotifyTrack(input: string): Promise<SpotifyTrack> {
  const id = parseSpotifyTrackId(input);
  if (!id) throw new Error("Cole o link de uma faixa do Spotify.");
  const url = `https://open.spotify.com/track/${id}`;
  const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error("Não encontrei essa faixa. Confira o link do Spotify.");
  const data = (await res.json()) as { title?: unknown };
  if (typeof data.title !== "string" || !data.title.trim()) throw new Error("O Spotify não informou o nome dessa faixa.");
  return { id, title: data.title.trim().slice(0, 200) };
}
