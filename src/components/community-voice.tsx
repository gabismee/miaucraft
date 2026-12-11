import { useEffect, useRef, useState } from "react";
import { Headphones, Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar, type Author } from "@/components/user-avatar";
import { MemberName } from "@/components/member-name";
import { useCommunityMembers } from "@/lib/communities";
import { VoiceRoom, type VoiceParticipant } from "@/lib/voice";

function RemoteAudio({ stream, silent, retry, onBlocked }: { stream: MediaStream; silent: boolean; retry: number; onBlocked: () => void }) {
  const ref = useRef<HTMLAudioElement>(null);
  const onBlockedRef = useRef(onBlocked);
  onBlockedRef.current = onBlocked;
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    audio.srcObject = stream;
    void audio.play().catch((cause: unknown) => {
      if (cause instanceof DOMException && cause.name === "NotAllowedError") onBlockedRef.current();
    });
    return () => { audio.pause(); audio.srcObject = null; };
  }, [stream, retry]);
  return <audio ref={ref} autoPlay playsInline muted={silent} />;
}

export function CommunityVoice({ communityId, userId, isMember }: { communityId: string; userId: string; isMember: boolean }) {
  const room = useRef<VoiceRoom | null>(null);
  const mounted = useRef(true);
  const [active, setActive] = useState(false);
  const [joining, setJoining] = useState(false);
  const [muted, setMuted] = useState(false);
  const [silent, setSilent] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [error, setError] = useState("");
  const [blockedAudio, setBlockedAudio] = useState(false);
  const [retryAudio, setRetryAudio] = useState(0);
  const members = useCommunityMembers(communityId);

  useEffect(() => {
    mounted.current = true;
    const leave = () => { void room.current?.stop(); };
    window.addEventListener("pagehide", leave);
    return () => { mounted.current = false; window.removeEventListener("pagehide", leave); leave(); room.current = null; };
  }, [communityId]);
  useEffect(() => { if (!isMember) void room.current?.stop(); }, [isMember]);

  const join = async () => {
    if (joining || active || !isMember) return;
    setJoining(true); setError(""); setMuted(false); setSilent(false);
    const next = new VoiceRoom(communityId,
      (peers) => { if (mounted.current) setParticipants(peers); },
      (message) => { if (mounted.current) setError(message); },
      () => { if (mounted.current) { setActive(false); setParticipants([]); } });
    room.current = next;
    try { const started = await next.start(); if (started && mounted.current && room.current === next) setActive(true); }
    catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : "Não foi possível entrar na chamada."); }
    finally { if (mounted.current) setJoining(false); }
  };

  return (
    <section aria-label="Chamada de voz" className="shrink-0 border-b border-border bg-secondary/40 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-sm font-semibold"><Headphones className="size-4 shrink-0 text-primary" />Chamada de voz{active && <span className="text-xs font-normal text-muted-foreground">· {participants.length} {participants.length === 1 ? "pessoa" : "pessoas"}</span>}</div>
        {active ? <div className="flex shrink-0 gap-2">
          <Button size="sm" variant={muted ? "secondary" : "outline"} aria-label={muted ? "Ligar microfone" : "Desligar microfone"} title={muted ? "Ligar microfone" : "Desligar microfone"} aria-pressed={muted} onClick={() => { room.current?.setMuted(!muted); setMuted(!muted); }}>{muted ? <MicOff /> : <Mic />}</Button>
          <Button size="sm" variant="outline" aria-label={silent ? "Ouvir chamada" : "Silenciar áudio da chamada"} title={silent ? "Ouvir chamada" : "Silenciar áudio da chamada"} aria-pressed={silent} onClick={() => setSilent(!silent)}>{silent ? <VolumeX /> : <Volume2 />}</Button>
          <Button size="sm" variant="destructive" onClick={() => { void room.current?.stop(); }}><PhoneOff />Sair da call</Button>
        </div> : <Button size="sm" variant="outline" disabled={joining || !isMember} onClick={() => { void join(); }}><Phone />{joining ? "Conectando…" : "Entrar na call"}</Button>}
      </div>
      {active && <div className="mt-2 flex max-h-28 flex-wrap gap-x-4 gap-y-2 overflow-y-auto" aria-live="polite">
        {participants.map((p) => {
          const profile = members.data?.find((m) => m.user_id === p.user_id)?.profile;
          const author: Author = profile ?? { id: p.user_id, display_name: "Membro", avatar_url: null };
          return <div key={p.session_id} className="flex min-w-0 max-w-full items-center gap-2 text-xs">
            <UserAvatar name={author.display_name} path={author.avatar_url} className="size-6" />
            <span className="max-w-36 truncate"><MemberName profile={author} />{p.user_id === userId && " (você)"}</span>
            {p.muted ? <MicOff aria-label="Microfone desligado" className="size-3 text-muted-foreground" /> : <Mic aria-label="Microfone ligado" className="size-3 text-primary" />}
            {!p.connected && <span className="text-muted-foreground">Conectando…</span>}
            {p.stream && <RemoteAudio stream={p.stream} silent={silent} retry={retryAudio} onBlocked={() => setBlockedAudio(true)} />}
          </div>;
        })}
      </div>}
      {blockedAudio && active && <Button className="mt-2" variant="outline" size="sm" onClick={() => { setBlockedAudio(false); setRetryAudio((n) => n + 1); }}><Volume2 />Ativar áudio</Button>}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </section>
  );
}