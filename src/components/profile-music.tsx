import { Music, Pause, Play, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clampStart, lookupSong, MUSIC_MAX_START, searchSongs, type Song } from "@/lib/music";

export type ProfileSong = Song & { start: number };

/** Plays the chosen excerpt of a song preview, from its start second to the end of the preview. */
function useExcerpt(song: ProfileSong | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const retried = useRef(false);
  const key = song ? `${song.id}:${song.previewUrl}:${song.start}` : "";

  useEffect(() => {
    retried.current = false;
    setPlaying(false);
    setProgress(0);
    return () => {
      audio.current?.pause();
      audio.current = null;
    };
  }, [key]);

  const start = (url: string) => {
    if (!song) return;
    const el = new Audio(url);
    audio.current = el;
    el.addEventListener("loadedmetadata", () => {
      el.currentTime = Math.min(song.start, Math.max(0, el.duration - 1));
    });
    el.addEventListener("timeupdate", () => {
      const length = el.duration - song.start;
      setProgress(length > 0 ? Math.min(1, Math.max(0, (el.currentTime - song.start) / length)) : 0);
    });
    el.addEventListener("ended", () => {
      setPlaying(false);
      setProgress(0);
      audio.current = null;
    });
    el.addEventListener("error", async () => {
      audio.current = null;
      // The stored address may be old: ask the catalogue for the current one, once.
      const fresh = retried.current ? null : await lookupSong(song.id).catch(() => null);
      retried.current = true;
      if (fresh && fresh.previewUrl !== url) start(fresh.previewUrl);
      else {
        setPlaying(false);
        toast.error("Não foi possível tocar esta música.");
      }
    });
    el.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  };

  const toggle = () => {
    if (!song) return;
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
    } else if (audio.current) {
      audio.current.play().then(() => setPlaying(true));
    } else start(song.previewUrl);
  };

  return { playing, progress, toggle };
}

/** Music player shown on a profile. */
export function ProfileMusic({ song }: { song: ProfileSong }) {
  const { playing, progress, toggle } = useExcerpt(song);
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-muted/60 p-2.5">
      {song.artworkUrl ? (
        <img src={song.artworkUrl} alt="" className="size-12 shrink-0 rounded-sm object-cover" />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground">
          <Music className="size-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{song.title}</p>
        <p className="truncate text-xs text-muted-foreground">{song.artist}</p>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border">
          <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
      <Button
        type="button"
        size="icon"
        className="shrink-0 rounded-full"
        aria-label={playing ? "Pausar música" : "Tocar música"}
        onClick={toggle}
      >
        {playing ? <Pause /> : <Play />}
      </Button>
    </div>
  );
}

/** Search for a song and choose where its excerpt starts. */
export function MusicPicker({ value, onChange }: { value: ProfileSong | null; onChange: (song: ProfileSong | null) => void }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Song[] | null>(null);
  const [searching, setSearching] = useState(false);

  async function search() {
    if (term.trim().length < 2) return;
    setSearching(true);
    try {
      setResults(await searchSongs(term));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível buscar músicas.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-3">
      {value && (
        <div className="space-y-2">
          <ProfileMusic song={value} />
          <label className="block text-sm">
            <span className="font-bold">Começar o trecho em {value.start} s</span>
            <input
              type="range"
              min={0}
              max={MUSIC_MAX_START}
              step={1}
              value={value.start}
              aria-label="Começo do trecho, em segundos"
              onChange={(e) => onChange({ ...value, start: clampStart(Number(e.target.value)) })}
              className="mt-1 block w-full accent-primary"
            />
            <span className="text-xs text-muted-foreground">
              O perfil toca a partir deste ponto até o fim da prévia (cerca de 30 s).
            </span>
          </label>
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(null)}>
            Tirar a música do perfil
          </Button>
        </div>
      )}
      <div className="flex gap-2">
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          placeholder="Nome da música ou artista"
          aria-label="Buscar música"
        />
        <Button type="button" variant="outline" disabled={searching} onClick={search}>
          <Search /> {searching ? "Buscando…" : "Buscar"}
        </Button>
      </div>
      {results?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma música encontrada.</p>}
      <ul className="space-y-1">
        {results?.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onChange({ ...s, start: 0 })}
              className="flex w-full items-center gap-3 rounded-md p-1.5 text-left hover:bg-muted"
            >
              {s.artworkUrl && <img src={s.artworkUrl} alt="" className="size-10 shrink-0 rounded-sm object-cover" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{s.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{s.artist}</span>
              </span>
              <span className="text-xs font-bold text-primary">Escolher</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
