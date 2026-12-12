import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { hearsParticipant, VoiceRoom, type VoiceParticipant } from "@/lib/voice";

type ActiveCall = { communityId: string; channel: number };
type VoiceCall = {
  call: ActiveCall | null;
  joining: ActiveCall | null;
  participants: VoiceParticipant[];
  micOff: boolean;
  mutedAll: boolean;
  mutedUsers: ReadonlySet<string>;
  error: string;
  blockedAudio: boolean;
  join: (communityId: string, channel: number) => Promise<void>;
  leave: () => Promise<void>;
  setMicOff: (off: boolean) => void;
  setMutedAll: (muted: boolean) => void;
  toggleUser: (userId: string) => void;
  retryAudio: () => void;
};

const VoiceCallContext = createContext<VoiceCall | null>(null);

export function useVoiceCall() {
  const value = useContext(VoiceCallContext);
  if (!value) throw new Error("useVoiceCall precisa do VoiceCallProvider");
  return value;
}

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

/** Owns the one call a member can be in, so it keeps going while they browse other pages or tabs. */
export function VoiceCallProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const room = useRef<VoiceRoom | null>(null);
  const mounted = useRef(true);
  const [call, setCall] = useState<ActiveCall | null>(null);
  const [joining, setJoining] = useState<ActiveCall | null>(null);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [micOff, setMicOffState] = useState(false);
  const [mutedAll, setMutedAll] = useState(false);
  const [mutedUsers, setMutedUsers] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [blockedAudio, setBlockedAudio] = useState(false);
  const [retry, setRetry] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const stop = () => { void room.current?.stop(); };
    window.addEventListener("pagehide", stop);
    return () => { mounted.current = false; window.removeEventListener("pagehide", stop); stop(); room.current = null; };
  }, []);

  const leave = useCallback(async () => { await room.current?.stop(); }, []);

  const join = useCallback(async (communityId: string, channel: number) => {
    if (busy.current) return;
    busy.current = true;
    const target = { communityId, channel };
    setJoining(target); setError("");
    try {
      await room.current?.stop();
      if (!mounted.current) return;
      setMicOffState(false); setMutedAll(false); setMutedUsers(new Set()); setBlockedAudio(false);
      const next: VoiceRoom = new VoiceRoom(communityId, channel,
        (peers) => { if (mounted.current && room.current === next) setParticipants(peers); },
        (message) => { if (mounted.current && room.current === next) setError(message); },
        () => { if (mounted.current && room.current === next) { setCall(null); setParticipants([]); } });
      room.current = next;
      const started = await next.start();
      if (started && mounted.current && room.current === next) setCall(target);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Não foi possível entrar na chamada.");
    } finally {
      busy.current = false;
      if (mounted.current) setJoining(null);
    }
  }, []);

  const setMicOff = useCallback((off: boolean) => { room.current?.setMuted(off); setMicOffState(off); }, []);
  const toggleUser = useCallback((id: string) => {
    setMutedUsers((current) => { const next = new Set(current); if (!next.delete(id)) next.add(id); return next; });
  }, []);
  const retryAudio = useCallback(() => { setBlockedAudio(false); setRetry((n) => n + 1); }, []);

  const value = useMemo<VoiceCall>(
    () => ({ call, joining, participants, micOff, mutedAll, mutedUsers, error, blockedAudio, join, leave, setMicOff, setMutedAll, toggleUser, retryAudio }),
    [call, joining, participants, micOff, mutedAll, mutedUsers, error, blockedAudio, join, leave, setMicOff, toggleUser, retryAudio],
  );

  return (
    <VoiceCallContext.Provider value={value}>
      {children}
      {call && participants.map((p) => p.stream && p.user_id !== userId && (
        <RemoteAudio key={p.session_id} stream={p.stream} silent={!hearsParticipant(p.user_id, mutedAll, mutedUsers)} retry={retry} onBlocked={() => setBlockedAudio(true)} />
      ))}
    </VoiceCallContext.Provider>
  );
}
