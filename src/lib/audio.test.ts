import { describe, expect, it } from "vitest";
import { audioSeconds, baseAudioType, formatAudioTime, MAX_AUDIO_SECONDS, pickRecordType } from "./audio";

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
