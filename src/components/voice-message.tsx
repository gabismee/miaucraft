import { Mic, Pause, Play, Send, Square, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { audioSeconds, formatAudioTime, MAX_AUDIO_SECONDS, pickRecordType } from "@/lib/audio";
import { useSignedUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Play/pause with a progress bar. The length comes from the recording, since recorded files often lack it. */
export function AudioPlayer({ src, seconds, label, className }: { src: string | null; seconds: number; label: string; className?: string | undefined }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const total = Math.max(1, seconds);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  };

  return (
    <div className={cn("flex w-full max-w-xs items-center gap-2 rounded-full border border-border bg-muted/60 py-1 pl-1 pr-3", className)}>
      <button
        type="button"
        onClick={toggle}
        disabled={!src}
        aria-label={playing ? `Pausar ${label}` : `Ouvir ${label}`}
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <input
        type="range"
        min={0}
        max={total}
        step={0.1}
        value={Math.min(at, total)}
        disabled={!src}
        aria-label={`Posição do ${label}`}
        onChange={(e) => {
          const v = Number(e.target.value);
          setAt(v);
          if (audio.current) audio.current.currentTime = v;
        }}
        className="h-1 min-w-0 flex-1 accent-primary"
      />
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {formatAudioTime(playing || at > 0 ? at : total)}
      </span>
      {src && (
        <audio
          ref={audio}
          src={src}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
          onEnded={() => {
            setPlaying(false);
            setAt(0);
          }}
          className="hidden"
        />
      )}
    </div>
  );
}

/** An audio stored in the private bucket. */
export function AudioMessage({ path, seconds, label, className }: { path: string; seconds: number; label: string; className?: string | undefined }) {
  const url = useSignedUrl(path);
  return <AudioPlayer src={url} seconds={seconds} label={label} className={className} />;
}

type Take = { blob: Blob; seconds: number; url: string };

/**
 * Records as soon as it opens; when stopped it shows the recording to be heard, and only "Enviar" sends it.
 * Closing or discarding turns the microphone off.
 */
export function VoiceRecorder({
  onSend,
  onClose,
  sending,
  sendLabel = "Enviar áudio",
  sendIcon,
}: {
  onSend: (take: { blob: Blob; seconds: number }) => void;
  onClose: () => void;
  sending: boolean;
  /** What accepting the recording is called (a post attaches it instead of sending). */
  sendLabel?: string;
  sendIcon?: ReactNode;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let url: string | null = null;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
          throw new Error("Este navegador não grava áudio.");
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const type = pickRecordType((t) => MediaRecorder.isTypeSupported(t));
        const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
        const chunks: Blob[] = [];
        let startedAt = 0;
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        rec.onstart = () => {
          startedAt = performance.now();
          setRecording(true);
          timer = setInterval(() => {
            const s = (performance.now() - startedAt) / 1000;
            setElapsed(s);
            if (s >= MAX_AUDIO_SECONDS && rec.state === "recording") rec.stop();
          }, 200);
        };
        rec.onstop = () => {
          clearInterval(timer);
          stream?.getTracks().forEach((t) => t.stop());
          if (cancelled) return;
          setRecording(false);
          const blob = new Blob(chunks, { type: rec.mimeType || type });
          if (blob.size === 0) {
            setError("A gravação ficou vazia. Tente de novo.");
            return;
          }
          url = URL.createObjectURL(blob);
          setTake({ blob, seconds: audioSeconds(performance.now() - startedAt), url });
        };
        recorder.current = rec;
        rec.start();
      } catch (e) {
        if (cancelled) return;
        const name = e instanceof DOMException ? e.name : "";
        setError(
          name === "NotAllowedError" || name === "SecurityError"
            ? "Permita o uso do microfone no navegador para gravar áudio."
            : name === "NotFoundError"
              ? "Nenhum microfone foi encontrado neste aparelho."
              : e instanceof Error && e.message === "Este navegador não grava áudio."
                ? e.message
                : "Não foi possível começar a gravação.",
        );
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream?.getTracks().forEach((t) => t.stop());
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  return (
    <div className="flex items-center gap-2 p-3" role="group" aria-label="Gravar áudio">
      <Button type="button" variant="outline" size="icon" onClick={onClose} disabled={sending} aria-label="Descartar áudio">
        <Trash2 />
      </Button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {error ? (
          <p className="text-sm text-destructive" role="alert">{error}</p>
        ) : take ? (
          <AudioPlayer src={take.url} seconds={take.seconds} label="áudio gravado" className="max-w-none" />
        ) : recording ? (
          <p className="flex items-center gap-2 text-sm" aria-live="off">
            <span className="size-2.5 animate-pulse rounded-full bg-destructive" />
            <Mic className="size-4 text-muted-foreground" />
            <span className="tabular-nums">{formatAudioTime(elapsed)}</span>
            <span className="text-xs text-muted-foreground">/ {formatAudioTime(MAX_AUDIO_SECONDS)}</span>
          </p>
        ) : (
          <Loading />
        )}
      </div>
      {take ? (
        <Button type="button" onClick={() => onSend(take)} disabled={sending} aria-label={sendLabel} title={sendLabel}>
          {sendIcon ?? <Send />}
        </Button>
      ) : (
        !error && (
          <Button type="button" onClick={() => recorder.current?.stop()} disabled={!recording} aria-label="Parar gravação">
            <Square />
          </Button>
        )
      )}
    </div>
  );
}
