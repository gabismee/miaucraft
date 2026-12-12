import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { hearsParticipant, initiatesVoice, VOICE_CHANNELS, VoiceRoom } from "./voice";

describe("community voice", () => {
  beforeEach(() => { vi.restoreAllMocks(); rpc.mockReset(); });

  it("elects exactly one caller for each pair", () => {
    expect(initiatesVoice("a", "b")).toBe(true);
    expect(initiatesVoice("b", "a")).toBe(false);
  });

  it("offers 3 calls per community", () => {
    expect(VOICE_CHANNELS).toEqual([1, 2, 3]);
  });

  it("mutes one person or everyone only for the listener", () => {
    expect(hearsParticipant("ana", false, new Set())).toBe(true);
    expect(hearsParticipant("ana", false, new Set(["ana"]))).toBe(false);
    expect(hearsParticipant("bia", false, new Set(["ana"]))).toBe(true);
    expect(hearsParticipant("bia", true, new Set())).toBe(false);
  });

  it("requests only microphone audio and releases it on leaving", async () => {
    const track = { stop: vi.fn(), enabled: true };
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [track], getAudioTracks: () => [track] });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    vi.stubGlobal("window", { RTCPeerConnection: class {} });
    rpc.mockImplementation((name: string) => Promise.resolve({ error: null, data: name === "voice_sync" ? { peers: [], signals: [] } : null }));
    const room = new VoiceRoom("community", 2, vi.fn(), vi.fn(), vi.fn());
    expect(await room.start()).toBe(true);
    expect(rpc).toHaveBeenCalledWith("voice_join", expect.objectContaining({ _community: "community", _channel: 2 }));
    expect(getUserMedia).toHaveBeenCalledWith({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    room.setMuted(true);
    expect(track.enabled).toBe(false);
    room.setMuted(false);
    expect(track.enabled).toBe(true);
    await room.stop();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("voice_leave", expect.objectContaining({ _session: expect.any(String) }));
    vi.unstubAllGlobals();
  });

  it("does not join when microphone permission is denied", async () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException("Denied", "NotAllowedError")) } });
    vi.stubGlobal("window", { RTCPeerConnection: class {} });
    const room = new VoiceRoom("community", 2, vi.fn(), vi.fn(), vi.fn());
    await expect(room.start()).rejects.toThrow("Permita o acesso ao microfone");
    expect(rpc).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});