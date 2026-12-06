import { describe, expect, it } from "vitest";
import { clampStart, MUSIC_MAX_START } from "./music";

describe("trecho da música do perfil", () => {
  it("o começo do trecho fica dentro da prévia de 30 s", () => {
    expect(clampStart(12)).toBe(12);
    expect(clampStart(-4)).toBe(0);
    expect(clampStart(90)).toBe(MUSIC_MAX_START);
  });
});
