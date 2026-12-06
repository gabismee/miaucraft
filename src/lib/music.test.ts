import { describe, expect, it } from "vitest";
import { clampExcerpt, formatTime } from "./music";

describe("trecho da música do perfil", () => {
  it("o trecho fica dentro da prévia de 30 s", () => {
    expect(clampExcerpt(5, 20)).toEqual({ start: 5, length: 15 });
    expect(clampExcerpt(-4, 90)).toEqual({ start: 0, length: 30 });
  });
  it("o trecho tem pelo menos 5 s", () => {
    expect(clampExcerpt(10, 11)).toEqual({ start: 10, length: 5 });
    expect(clampExcerpt(29, 30)).toEqual({ start: 25, length: 5 });
  });
  it("mostra o tempo como minutos e segundos", () => {
    expect(formatTime(7)).toBe("0:07");
    expect(formatTime(30)).toBe("0:30");
  });
});
