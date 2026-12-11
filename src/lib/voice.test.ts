import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { initiatesVoice, VoiceRoom } from "./voice";

describe("community voice", () => {
  beforeEach(() => { vi.restoreAllMocks(); rpc.mockReset(); });

  it("elects exactly one caller for each pair", () => {
    expect(initiatesVoice("a", "b")).toBe(true);
    expect(initiatesVoice("b", "a")).toBe(false);
  });

  it("requests only microphone audio and releases it on leaving", async () => {
    const track = { stop: vi.fn(), enabled: true };
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [track], getAudioTracks: () => [track] });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    vi.stubGlobal("window", { RTCPeerConnection: class {} });
    rpc.mockImplementation((name: string) => Promise.resolve({ error: null, data: name === "voice_sync" ? { peers: [], signals: [] } : null }));
    const room = new VoiceRoom("community", vi.fn(), vi.fn(), vi.fn());
    expect(await room.start()).toBe(true);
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
    const room = new VoiceRoom("community", vi.fn(), vi.fn(), vi.fn());
    await expect(room.start()).rejects.toThrow("Permita o acesso ao microfone");
    expect(rpc).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});