import * as SliderPrimitive from "@radix-ui/react-slider";
import { Music, Pause, Play, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clampExcerpt, formatTime, lookupSong, MUSIC_MIN_LENGTH, PREVIEW_SECONDS, searchSongs, type Song } from "@/lib/music";
import { cn } from "@/lib/utils";

/** A song plus the excerpt of its preview that the profile plays. */
export type ProfileSong = Song & { start: number; length: number };

/** Plays the chosen excerpt of a song preview. */
function useExcerpt(song: ProfileSong | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replay, setReplay] = useState(0);
  const retried = useRef(false);
  const key = song ? `${song.id}:${song.previewUrl}:${song.start}:${song.length}` : "";

  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
    setProgress(0);
  };

  useEffect(() => {
    retried.current = false;
    return stop;
  }, [key]);

  const start = (url: string) => {
    if (!song) return;
    const el = new Audio(url);
    audio.current = el;
    const end = song.start + song.length;
    el.addEventListener("loadedmetadata", () => {
      el.currentTime = Math.min(song.start, Math.max(0, el.duration - 1));
    });
    el.addEventListener("timeupdate", () => {
      if (audio.current !== el) return;
      if (el.currentTime >= end) return stop();
      setProgress(Math.min(1, Math.max(0, (el.currentTime - song.start) / song.length)));
    });
    el.addEventListener("ended", () => audio.current === el && stop());
    el.addEventListener("error", async () => {
      if (audio.current !== el) return;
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
      () => audio.current === el && setPlaying(true),
      () => audio.current === el && setPlaying(false),
    );
  };

  // Asked to play again from the start of the excerpt (after it was adjusted).
  useEffect(() => {
    if (replay === 0 || !song) return;
    stop();
    start(song.previewUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay]);

  const toggle = () => {
    if (!song) return;
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
    } else if (audio.current) {
      audio.current.play().then(() => setPlaying(true));
    } else start(song.previewUrl);
  };

  return { playing, progress, toggle, restart: () => setReplay((n) => n + 1) };
}

type Player = Pick<ReturnType<typeof useExcerpt>, "playing" | "progress" | "toggle">;

function SongCard({ song, player }: { song: ProfileSong; player: Player }) {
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
          <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${player.progress * 100}%` }} />
        </div>
      </div>
      <Button
        type="button"
        size="icon"
        className="shrink-0 rounded-full"
        aria-label={player.playing ? "Pausar música" : "Tocar música"}
        onClick={player.toggle}
      >
        {player.playing ? <Pause /> : <Play />}
      </Button>
    </div>
  );
}

/** Music player shown on a profile. */
export function ProfileMusic({ song }: { song: ProfileSong }) {
  return <SongCard song={song} player={useExcerpt(song)} />;
}

const BARS = 56;
/** Bar heights that look like a sound wave and are always the same for the same song. */
const barHeight = (songId: number, i: number) => 25 + (Math.abs(Math.sin(songId * 0.37 + i * 1.7) * 43758.5453) % 1) * 75;

/** Drag the start and the end of the excerpt over the whole preview, like trimming a clip. */
function Trimmer({ song, onChange }: { song: ProfileSong; onChange: (song: ProfileSong) => void }) {
  const player = useExcerpt(song);
  const [duration, setDuration] = useState(PREVIEW_SECONDS);

  // The real length of this preview (most are 30 s).
  useEffect(() => {
    const el = new Audio();
    el.preload = "metadata";
    el.addEventListener("loadedmetadata", () => Number.isFinite(el.duration) && setDuration(Math.floor(el.duration)));
    el.src = song.previewUrl;
    return () => {
      el.src = "";
    };
  }, [song.previewUrl]);

  const end = song.start + song.length;
  const thumb =
    "block h-9 w-3 cursor-ew-resize rounded-sm border border-primary bg-primary shadow focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-2">
      <SongCard song={song} player={player} />
      <div className="rounded-md border border-border p-3">
        <p className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-bold">
            Trecho: {formatTime(song.start)} – {formatTime(end)}
          </span>
          <span className="text-xs text-muted-foreground">
            {song.length} s de {formatTime(duration)}
          </span>
        </p>
        <SliderPrimitive.Root
          className="relative mt-2 flex h-12 w-full touch-none select-none items-center"
          min={0}
          max={duration}
          step={1}
          minStepsBetweenThumbs={MUSIC_MIN_LENGTH}
          value={[song.start, end]}
          onValueChange={([a = 0, b = duration]) => onChange({ ...song, ...clampExcerpt(a, b, duration) })}
          onValueCommit={player.restart}
        >
          <SliderPrimitive.Track className="relative flex h-10 w-full grow items-center gap-[2px] overflow-hidden rounded-sm bg-muted px-0.5">
            {Array.from({ length: BARS }, (_, i) => {
              const at = ((i + 0.5) / BARS) * duration;
              return (
                <span
                  key={i}
                  className={cn("flex-1 rounded-full", at >= song.start && at <= end ? "bg-primary" : "bg-muted-foreground/30")}
                  style={{ height: `${barHeight(song.id, i)}%` }}
                />
              );
            })}
            <SliderPrimitive.Range className="absolute inset-y-0 border-y-2 border-primary" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb className={thumb} aria-label="Começo do trecho" />
          <SliderPrimitive.Thumb className={thumb} aria-label="Fim do trecho" />
        </SliderPrimitive.Root>
        <p className="mt-1 flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>0:00</span>
          <span>Arraste as duas alças para escolher o trecho</span>
          <span>{formatTime(duration)}</span>
        </p>
      </div>
    </div>
  );
}

/** Search for a song and choose which part of its preview the profile plays. */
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
        <>
          <Trimmer song={value} onChange={onChange} />
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(null)}>
            Tirar a música do perfil
          </Button>
        </>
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
              onClick={() => onChange({ ...s, start: 0, length: 15 })}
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
