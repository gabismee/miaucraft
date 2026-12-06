import { describe, expect, it } from "vitest";
import { nextVote, scoreOf, sortBy } from "./forum";

describe("votos do fórum", () => {
  it("cada pessoa tem um voto: clicar de novo tira, clicar na outra seta troca", () => {
    expect(nextVote(0, 1)).toBe(1);
    expect(nextVote(1, 1)).toBe(0);
    expect(nextVote(1, -1)).toBe(-1);
  });
  it("a nota é votos para cima menos votos para baixo", () => {
    expect(scoreOf([{ value: 1 }, { value: 1 }, { value: -1 }])).toBe(1);
  });
  it("ordena por Novos, Mais votados e Em alta", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const old = { id: "old", score: 10, created_at: "2026-11-01T12:00:00Z" };
    const fresh = { id: "fresh", score: 2, created_at: "2026-12-06T11:00:00Z" };
    expect(sortBy([old, fresh], "new", now)[0]?.id).toBe("fresh");
    expect(sortBy([fresh, old], "top", now)[0]?.id).toBe("old");
    expect(sortBy([old, fresh], "hot", now)[0]?.id).toBe("fresh");
  });
});
