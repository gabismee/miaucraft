import { beforeEach, describe, expect, it, vi } from "vitest";
import { audioSeconds, baseAudioType, formatAudioTime, MAX_AUDIO_SECONDS, pickRecordType, saveCommentAudio } from "./audio";

const storage = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => storage } } }));

describe("áudio do chat", () => {
  it("um áudio tem no máximo 2 minutos", () => {
    expect(MAX_AUDIO_SECONDS).toBe(120);
    expect(audioSeconds(500_000)).toBe(120);
  });

  it("um áudio tem pelo menos 1 segundo", () => {
    expect(audioSeconds(200)).toBe(1);
    expect(audioSeconds(7_400)).toBe(7);
  });

  it("mostra o tempo em minutos e segundos", () => {
    expect(formatAudioTime(75)).toBe("1:15");
    expect(formatAudioTime(4.9)).toBe("0:04");
  });

  it("escolhe o primeiro formato que o aparelho grava", () => {
    expect(pickRecordType((t) => t.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(pickRecordType(() => false)).toBe("");
    expect(baseAudioType("audio/webm;codecs=opus")).toBe("audio/webm");
  });
});

describe("áudio nos comentários e respostas", () => {
  beforeEach(() => {
    storage.upload.mockReset().mockResolvedValue({ error: null });
    storage.remove.mockReset().mockResolvedValue({ error: null });
  });

  it("salva um comentário somente com áudio e a duração gravada", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    await saveCommentAudio("member", { blob: new Blob(["audio"], { type: "audio/webm" }), seconds: 3 }, save);
    expect(save).toHaveBeenCalledWith({ audio_url: expect.stringMatching(/^member\/.+\.webm$/), audio_seconds: 3 });
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it("não envia gravação acima de dois minutos", async () => {
    const save = vi.fn();
    await expect(saveCommentAudio("member", { blob: new Blob(["audio"], { type: "audio/webm" }), seconds: 121 }, save)).rejects.toThrow();
    expect(storage.upload).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it("remove o arquivo se o comentário ou resposta não for salvo", async () => {
    await expect(saveCommentAudio("member", { blob: new Blob(["audio"], { type: "audio/webm" }), seconds: 3 }, async () => { throw new Error("falha"); })).rejects.toThrow("falha");
    expect(storage.remove).toHaveBeenCalledWith([expect.stringMatching(/^member\/.+\.webm$/)]);
  });
});
