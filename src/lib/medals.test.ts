import { describe, expect, it } from "vitest";
import { CHRISTMAS_MEDAL, isChristmasMedalAvailable } from "./medals";

describe("prazo da medalha Valeu Natalina", () => {
  it("aceita entregas até o último instante de 31/12/2026 em Brasília", () => {
    expect(isChristmasMedalAvailable(new Date("2027-01-01T02:59:59.999Z"))).toBe(true);
  });

  it("recusa entregas a partir da meia-noite de 01/01/2027 em Brasília", () => {
    expect(isChristmasMedalAvailable(new Date(CHRISTMAS_MEDAL.deadline))).toBe(false);
    expect(isChristmasMedalAvailable(new Date("2027-01-01T03:00:00.001Z"))).toBe(false);
  });
});
