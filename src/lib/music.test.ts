import { describe, expect, it } from "vitest";
import { clampExcerpt, formatTime, parseYoutubeId } from "./music";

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
  it("numa música inteira o trecho tem no máximo 30 segundos", () => {
    expect(clampExcerpt(60, 200, 240)).toEqual({ start: 60, length: 30 });
    // arrastar o fim puxa o começo junto
    expect(clampExcerpt(60, 120, 240, { start: 60, length: 30 })).toEqual({ start: 90, length: 30 });
    // arrastar o começo puxa o fim junto
    expect(clampExcerpt(10, 90, 240, { start: 60, length: 30 })).toEqual({ start: 10, length: 30 });
    expect(clampExcerpt(100, 120, 240)).toEqual({ start: 100, length: 20 });
  });
  it("reconhece links do YouTube", () => {
    expect(parseYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("music.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("https://exemplo.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYoutubeId("qualquer coisa")).toBeNull();
  });
});
