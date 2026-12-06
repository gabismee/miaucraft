import { describe, expect, it } from "vitest";
import { WIKI_LIMITS, wikiLetters } from "./wiki";

describe("texto da wiki", () => {
  it("aceita muito mais letras que uma publicação (50 mil)", () => {
    expect(WIKI_LIMITS.body).toBe(50000);
  });
  it("a formatação não conta para o limite", () => {
    expect(wikiLetters("[b]Farm[/b] de [c=#ff0000]ferro[/c]")).toBe("Farm de ferro".length);
  });
});
