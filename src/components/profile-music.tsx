import * as SliderPrimitive from "@radix-ui/react-slider";
import { Link2, Music, Pause, Play, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  clampExcerpt,
  formatTime,
  lookupSong,
  MUSIC_MAX_LENGTH,
  MUSIC_MIN_LENGTH,
  parseYoutubeId,
  PREVIEW_SECONDS,
  searchSongs,
  type Song,
  youtubeSong,
} from "@/lib/music";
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

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
};
type YTApi = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      width: number;
      height: number;
      playerVars: Record<string, number>;
      events: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: () => void };
    },
  ) => YTPlayer;
};
type YTWindow = Window & { YT?: YTApi; onYouTubeIframeAPIReady?: () => void };

let youtubeApi: Promise<YTApi> | null = null;
/** Loads YouTube's player script once per visit. */
function loadYoutube(): Promise<YTApi> {
  youtubeApi ??= new Promise<YTApi>((resolve, reject) => {
    const w = window as YTWindow;
    if (w.YT?.Player) return resolve(w.YT);
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (w.YT) resolve(w.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      youtubeApi = null;
      reject(new Error("YouTube indisponível"));
    };
    document.head.append(script);
  });
  return youtubeApi;
}

/** Plays the chosen excerpt of a whole song through YouTube's own player, kept off screen. */
function useYoutubeExcerpt(song: ProfileSong | null) {
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const range = useRef({ start: 0, length: MUSIC_MAX_LENGTH });
  if (song) range.current = { start: song.start, length: song.length };
  const videoId = song?.youtubeId;

  useEffect(() => {
    if (!videoId) return;
    let gone = false;
    let made: YTPlayer | null = null;
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:200px;height:200px;";
    const target = document.createElement("div");
    host.append(target);
    document.body.append(host);
    const readDuration = () => {
      const d = made?.getDuration() ?? 0;
      if (d > 0) setDuration(Math.floor(d));
    };
    loadYoutube().then(
      (YT) => {
        if (gone) return;
        made = new YT.Player(target, {
          videoId,
          width: 200,
          height: 200,
          playerVars: { controls: 0, playsinline: 1, disablekb: 1 },
          events: {
            onReady: () => {
              if (gone) return;
              player.current = made;
              readDuration();
            },
            onStateChange: (e) => {
              if (gone) return;
              readDuration();
              if (e.data === 1) setPlaying(true);
              if (e.data === 0 || e.data === 2) setPlaying(false);
            },
            onError: () => {
              if (gone) return;
              setPlaying(false);
              toast.error("Não foi possível tocar esta música do YouTube.");
            },
          },
        });
      },
      () => undefined,
    );
    const timer = window.setInterval(() => {
      const p = player.current;
      if (!p) return;
      readDuration();
      if (p.getPlayerState() !== 1) return;
      const { start, length } = range.current;
      const t = p.getCurrentTime();
      if (t >= start + length) {
        p.pauseVideo();
        setPlaying(false);
        setProgress(0);
      } else setProgress(Math.min(1, Math.max(0, (t - start) / length)));
    }, 200);
    return () => {
      gone = true;
      window.clearInterval(timer);
      player.current = null;
      try {
        made?.destroy();
      } catch {
        // the player may not have finished loading
      }
      host.remove();
      setPlaying(false);
      setProgress(0);
      setDuration(null);
    };
  }, [videoId]);

  const restart = () => {
    const p = player.current;
    if (!p) {
      toast("A música ainda está carregando. Tente de novo em instantes.");
      return;
    }
    p.seekTo(range.current.start, true);
    p.playVideo();
  };
  const toggle = () => {
    const p = player.current;
    if (!p) return restart();
    if (playing) {
      p.pauseVideo();
      return;
    }
    const { start, length } = range.current;
    const t = p.getCurrentTime();
    // Continue a paused excerpt; otherwise begin at its start.
    if (p.getPlayerState() === 2 && t >= start && t < start + length - 0.5) p.playVideo();
    else restart();
  };

  return { playing, progress, toggle, restart, duration };
}

/** The right player for the song: YouTube for whole songs, plain audio for catalogue previews. */
function usePlayer(song: ProfileSong | null) {
  const preview = useExcerpt(song && !song.youtubeId ? song : null);
  const youtube = useYoutubeExcerpt(song?.youtubeId ? song : null);
  return song?.youtubeId ? youtube : { ...preview, duration: null as number | null };
}

type Player = Pick<ReturnType<typeof usePlayer>, "playing" | "progress" | "toggle">;

function SongCard({ song, player }: { song: ProfileSong; player: Player }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-muted/60 p-2.5">
      {/* A record that spins while the song plays and stops where it is when paused. */}
      <span
        aria-hidden
        className="music-disc relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-border bg-accent text-accent-foreground"
        style={{ animationPlayState: player.playing ? "running" : "paused" }}
      >
        {song.artworkUrl ? <img loading="lazy" decoding="async" src={song.artworkUrl} alt="" className="size-full object-cover" /> : <Music className="size-5" />}
        <span className="absolute size-3 rounded-full border-2 border-border bg-background" />
      </span>
      {player.playing && (
        <span aria-hidden className="music-bars flex h-6 shrink-0 items-end gap-0.5">
          <span /><span /><span />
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

/** Starts the song as soon as its player is ready (the member already pressed play). */
function AutoMusic({ song }: { song: ProfileSong }) {
  const player = usePlayer(song);
  const started = useRef(false);
  const ready = !song.youtubeId || player.duration !== null;
  const toggle = player.toggle;
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    toggle();
    return () => {
      started.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return <SongCard song={song} player={player} />;
}

/** A song inside a list (posts): nothing is loaded until the member presses play. */
export function LazyMusic({ song }: { song: ProfileSong }) {
  const [on, setOn] = useState(false);
  return on ? <AutoMusic song={song} /> : <SongCard song={song} player={{ playing: false, progress: 0, toggle: () => setOn(true) }} />;
}

/** Music player shown on a profile. */
export function ProfileMusic({ song }: { song: ProfileSong }) {
  return <SongCard song={song} player={usePlayer(song)} />;
}

const BARS = 56;
/** Bar heights that look like a sound wave and are always the same for the same song. */
const barHeight = (songId: number, i: number) => 25 + (Math.abs(Math.sin(songId * 0.37 + i * 1.7) * 43758.5453) % 1) * 75;

/** Drag the start and the end of the excerpt over the whole preview, like trimming a clip. */
function Trimmer({ song, onChange }: { song: ProfileSong; onChange: (song: ProfileSong) => void }) {
  const player = usePlayer(song);
  const [previewDuration, setDuration] = useState(PREVIEW_SECONDS);
  const whole = !!song.youtubeId;
  const duration = whole ? (player.duration ?? Math.max(song.start + song.length, 180)) : previewDuration;

  // The real length of a catalogue preview (most are 30 s).
  useEffect(() => {
    if (!song.previewUrl) return;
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
    <div className="min-w-0 space-y-2">
      <SongCard song={song} player={player} />
      <div className="rounded-md border border-border p-3">
        <p className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-bold">
            Trecho: {formatTime(song.start)} – {formatTime(end)}
          </span>
          <span className="text-xs text-muted-foreground">
            {song.length} s de {whole && !player.duration ? "…" : formatTime(duration)}
          </span>
        </p>
        <SliderPrimitive.Root
          className="relative mt-2 flex h-12 w-full touch-none select-none items-center"
          min={0}
          max={duration}
          step={1}
          minStepsBetweenThumbs={MUSIC_MIN_LENGTH}
          value={[song.start, end]}
          onValueChange={([a = 0, b = duration]) => onChange({ ...song, ...clampExcerpt(a, b, duration, song) })}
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
          <span>Arraste as alças: até {MUSIC_MAX_LENGTH} s</span>
          <span>{formatTime(duration)}</span>
        </p>
      </div>
    </div>
  );
}

/** Search for a song and choose its excerpt; posts can hide the YouTube link field. */
export function MusicPicker({ value, onChange, removeLabel = "Tirar a música do perfil", searchOnly = false }: { value: ProfileSong | null; onChange: (song: ProfileSong | null) => void; removeLabel?: string; searchOnly?: boolean }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Song[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [link, setLink] = useState("");
  const [loadingLink, setLoadingLink] = useState(false);

  async function applyLink() {
    const id = parseYoutubeId(link);
    if (!id) return void toast.error("Cole o link de um vídeo do YouTube.");
    setLoadingLink(true);
    try {
      onChange({ ...(await youtubeSong(id)), start: 0, length: MUSIC_MAX_LENGTH });
      setLink("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível usar esse link.");
    } finally {
      setLoadingLink(false);
    }
  }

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
    <div className="min-w-0 space-y-3">
      {value && (
        <>
          <Trimmer song={value} onChange={onChange} />
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(null)}>
            {removeLabel}
          </Button>
        </>
      )}
      {!searchOnly && (
        <div className="space-y-1">
          <p className="text-sm font-bold">Música inteira: cole o link do YouTube</p>
          <div className="flex gap-2">
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
              }}
              placeholder="https://www.youtube.com/watch?v=…"
              aria-label="Link da música no YouTube"
            />
            <Button type="button" variant="outline" disabled={loadingLink} onClick={applyLink}>
              <Link2 /> {loadingLink ? "Abrindo…" : "Usar"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Você vê a música inteira e escolhe até {MUSIC_MAX_LENGTH} segundos dela.</p>
        </div>
      )}
      <div>
        <p className="text-sm font-bold">{searchOnly ? "Busque pelo nome" : "Ou busque pelo nome"}</p>
        <p className="text-xs text-muted-foreground">
          {searchOnly
            ? "A prévia gratuita tem 30 segundos. Arraste as alças para escolher o trecho que vai tocar no post."
            : "Pela busca só existe uma amostra de 30 s de cada música; você escolhe o trecho dentro dela. Para escolher qualquer parte da música inteira, use o link do YouTube acima."}
        </p>
      </div>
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
              onClick={() => {
                onChange({ ...s, start: 0, length: 15 });
                setResults(null);
                toast.success("Música escolhida. Arraste as alças para escolher o trecho.");
              }}
              className="flex w-full items-center gap-3 rounded-md p-1.5 text-left hover:bg-muted"
            >
              {s.artworkUrl && <img loading="lazy" decoding="async" src={s.artworkUrl} alt="" className="size-10 shrink-0 rounded-sm object-cover" />}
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
