import { describe, expect, it } from "vitest";
import { matchesServer } from "./servers";

describe("SMiauP (survival) e CMiauP (creative)", () => {
  it("o filtro de um servidor mostra o que é dele e o que vale para os dois", () => {
    expect(matchesServer("smiaup", "smiaup")).toBe(true);
    expect(matchesServer("ambos", "smiaup")).toBe(true);
    expect(matchesServer("cmiaup", "smiaup")).toBe(false);
    expect(matchesServer("ambos", "cmiaup")).toBe(true);
  });
  it("sem filtro aparece tudo", () => {
    expect(matchesServer("cmiaup", "todos")).toBe(true);
    expect(matchesServer("smiaup", "todos")).toBe(true);
  });
});
