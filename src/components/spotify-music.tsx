import { Link2, Music, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { spotifyEmbedUrl, spotifyTrack, type SpotifyTrack } from "@/lib/spotify";

/** Spotify's own player: the service supplies the available preview, normally 30 seconds. */
export function SpotifyMusic({ track }: { track: SpotifyTrack }) {
  return (
    <div className="min-w-0 space-y-2 rounded-md border border-border bg-muted/40 p-3">
      <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <Music className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 truncate font-bold text-foreground">{track.title}</span>
        <span className="shrink-0">Prévia do Spotify</span>
      </p>
      <iframe
        src={spotifyEmbedUrl(track.id)}
        title={`Prévia de ${track.title} no Spotify`}
        width="100%"
        height="152"
        loading="lazy"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        className="block w-full rounded-md border-0"
      />
    </div>
  );
}

/** Chooses a post's song by its Spotify link, without exposing credentials. */
export function SpotifyPicker({ value, onChange }: { value: SpotifyTrack | null; onChange: (track: SpotifyTrack | null) => void }) {
  const [link, setLink] = useState("");
  const [loading, setLoading] = useState(false);

  async function choose() {
    setLoading(true);
    try {
      onChange(await spotifyTrack(link));
      setLink("");
      toast.success("Música do Spotify escolhida.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível abrir essa música.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-w-0 space-y-3">
      {value && (
        <div className="space-y-2">
          <SpotifyMusic track={value} />
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(null)}>
            <X /> Tirar a música do post
          </Button>
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="spotify-post-link" className="text-sm font-bold">Link da música no Spotify</label>
        <div className="flex gap-2">
          <Input
            id="spotify-post-link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void choose();
              }
            }}
            placeholder="https://open.spotify.com/track/…"
            aria-label="Link da música no Spotify"
          />
          <Button type="button" variant="outline" disabled={loading || !link.trim()} onClick={() => void choose()}>
            <Link2 /> {loading ? "Abrindo…" : "Usar"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">No Spotify, abra a música, toque em Compartilhar e copie o link. O post usa o player oficial com a prévia de 30 segundos.</p>
      </div>
    </div>
  );
}
