import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

const peerSchema = z.object({ session_id: z.string().uuid(), user_id: z.string().uuid(), muted: z.boolean() });
const signalSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("offer"), sdp: z.string() }),
  z.object({ type: z.literal("answer"), sdp: z.string() }),
  z.object({ type: z.literal("candidate"), candidate: z.string(), sdpMid: z.string().nullable(), sdpMLineIndex: z.number().nullable() }),
]);
const syncSchema = z.object({ peers: z.array(peerSchema), signals: z.array(z.object({ id: z.string(), sender: z.string(), payload: signalSchema })) });
export type VoiceParticipant = z.infer<typeof peerSchema> & { connected: boolean; stream?: MediaStream };
type Signal = z.infer<typeof signalSchema>;
type Remote = { connection: RTCPeerConnection; candidates: RTCIceCandidateInit[]; stream?: MediaStream };

/** A community has this many separate calls. The database enforces the same range. */
export const VOICE_CHANNELS = [1, 2, 3] as const;
export const voiceChannelName = (channel: number) => `Call ${channel}`;

/** Muting is local: it only decides what this listener hears, never what others hear. */
export const hearsParticipant = (userId: string, mutedAll: boolean, mutedUsers: ReadonlySet<string>) => !mutedAll && !mutedUsers.has(userId);

const overviewSchema = z.array(z.object({ channel: z.number(), user_id: z.string().uuid(), muted: z.boolean() }));
export type VoiceOverview = z.infer<typeof overviewSchema>;
export async function fetchVoiceOverview(communityId: string): Promise<VoiceOverview> {
  const { data, error } = await supabase.rpc("voice_overview", { _community: communityId });
  if (error) throw error;
  return overviewSchema.parse(data);
}

export const initiatesVoice = (localSession: string, remoteSession: string) => localSession < remoteSession;

/** Audio stays peer-to-peer. Only short-lived, recipient-scoped signaling reaches the database. */
export class VoiceRoom {
  private session = crypto.randomUUID();
  private stream: MediaStream | null = null;
  private remotes = new Map<string, Remote>();
  private participants: z.infer<typeof peerSchema>[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;
  private joined = false;
  private syncing = false;
  private failures = 0;
  private muted = false;

  constructor(private communityId: string, private channel: number, private onParticipants: (peers: VoiceParticipant[]) => void, private onError: (message: string) => void, private onEnded: () => void) {}

  async start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error("Este navegador não permite chamadas de voz. Abra o site em um navegador atualizado.");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      if (this.closed) { this.stopTracks(); return false; }
      const { error } = await supabase.rpc("voice_join", { _community: this.communityId, _session: this.session, _channel: this.channel });
      if (error) throw new Error(error.message);
      this.joined = true;
      if (this.closed) { await supabase.rpc("voice_leave", { _session: this.session }); return false; }
      await this.sync();
      return !this.closed;
    } catch (error) {
      await this.stop();
      if (error instanceof DOMException && error.name === "NotAllowedError") throw new Error("Permita o acesso ao microfone para entrar na chamada.");
      if (error instanceof DOMException && error.name === "NotFoundError") throw new Error("Nenhum microfone foi encontrado neste aparelho.");
      throw error;
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.stream?.getAudioTracks().forEach((track) => { track.enabled = !muted; });
    this.participants = this.participants.map((p) => p.session_id === this.session ? { ...p, muted } : p);
    this.publish();
  }

  private publish() {
    if (this.closed) return;
    this.onParticipants(this.participants.map((p) => {
      const remote = this.remotes.get(p.session_id);
      return { ...p, connected: p.session_id === this.session || remote?.connection.connectionState === "connected", ...(remote?.stream ? { stream: remote.stream } : {}) };
    }));
  }

  private async send(recipient: string, payload: Signal) {
    if (this.closed) return;
    const { error } = await supabase.rpc("voice_send", { _session: this.session, _recipient: recipient, _payload: payload });
    // The recipient may have left between discovering the peer and sending its ICE candidate.
    if (error && error.code !== "P0001" && !this.closed) this.onError("Não foi possível conectar o áudio. Saia da chamada e tente novamente.");
  }

  private remote(id: string): Remote {
    const existing = this.remotes.get(id);
    if (existing) return existing;
    const connection = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] });
    const remote: Remote = { connection, candidates: [] };
    this.remotes.set(id, remote);
    this.stream?.getAudioTracks().forEach((track) => { if (this.stream) connection.addTrack(track, this.stream); });
    connection.onicecandidate = (event) => {
      if (!event.candidate) return;
      void this.send(id, { type: "candidate", candidate: event.candidate.candidate, sdpMid: event.candidate.sdpMid, sdpMLineIndex: event.candidate.sdpMLineIndex });
    };
    connection.ontrack = (event) => {
      remote.stream = event.streams[0] ?? new MediaStream([event.track]);
      this.publish();
    };
    connection.onconnectionstatechange = () => {
      this.publish();
      if (connection.connectionState === "failed" && !this.closed) this.onError("O áudio não conectou. Tente outra rede ou entre novamente na chamada.");
    };
    return remote;
  }

  private async receive(sender: string, payload: Signal) {
    if (this.closed || !this.participants.some((p) => p.session_id === sender)) return;
    const remote = this.remote(sender);
    const pc = remote.connection;
    if (payload.type === "candidate") {
      if (pc.remoteDescription) await pc.addIceCandidate(payload);
      else remote.candidates.push(payload);
      return;
    }
    await pc.setRemoteDescription(payload);
    for (const candidate of remote.candidates.splice(0)) await pc.addIceCandidate(candidate);
    if (payload.type === "offer") {
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (answer.sdp) await this.send(sender, { type: "answer", sdp: answer.sdp });
    }
  }

  private async sync() {
    if (this.closed || this.syncing) return;
    this.syncing = true;
    try {
      const { data, error } = await supabase.rpc("voice_sync", { _session: this.session, _muted: this.muted });
      if (this.closed) return;
      if (error) {
        if (error.code === "P0001") { this.onError("Sua participação na chamada terminou."); await this.stop(); return; }
        throw error;
      }
      const result = syncSchema.parse(data);
      this.participants = result.peers;
      for (const [id, remote] of this.remotes) {
        if (!result.peers.some((p) => p.session_id === id)) { remote.connection.close(); this.remotes.delete(id); }
      }
      for (const peer of result.peers) {
        if (peer.session_id === this.session || this.remotes.has(peer.session_id)) continue;
        const remote = this.remote(peer.session_id);
        if (initiatesVoice(this.session, peer.session_id)) {
          const offer = await remote.connection.createOffer();
          await remote.connection.setLocalDescription(offer);
          if (offer.sdp) await this.send(peer.session_id, { type: "offer", sdp: offer.sdp });
        }
      }
      for (const signal of result.signals) await this.receive(signal.sender, signal.payload);
      this.failures = 0;
      this.publish();
    } catch {
      if (++this.failures >= 3 && !this.closed) { this.onError("A conexão caiu. Entre na chamada novamente."); await this.stop(); }
    } finally {
      this.syncing = false;
      if (!this.closed) this.timer = setTimeout(() => { void this.sync(); }, 1500);
    }
  }

  private stopTracks() { this.stream?.getTracks().forEach((track) => track.stop()); this.stream = null; }

  async stop() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.stopTracks();
    this.remotes.forEach((remote) => remote.connection.close());
    this.remotes.clear();
    this.onEnded();
    if (this.joined) await supabase.rpc("voice_leave", { _session: this.session });
  }
}