import { describe, expect, it } from "vitest";
import { canDrawSecretSanta, secretSantaDeadline, secretSantaPhase } from "./secret-santa";

const open = { closes_at: "2026-12-24T02:59:59+00:00", drawn_at: null };

describe("amigo secreto", () => {
  it("keeps sign-ups open until 23/12 at 23:59 in Brasília", () => {
    expect(secretSantaPhase(open, Date.parse("2026-12-23T23:59:30-03:00"))).toBe("inscricoes");
    expect(secretSantaDeadline(open.closes_at)).toBe("23/12 às 23:59");
  });
  it("locks the list after the deadline, before the draw", () => {
    expect(secretSantaPhase(open, Date.parse("2026-12-24T00:00:00-03:00"))).toBe("aguardando");
  });
  it("stays drawn once the draw happened", () => {
    expect(secretSantaPhase({ ...open, drawn_at: "2026-12-24T12:00:00Z" }, Date.parse("2026-12-20T00:00:00Z"))).toBe("sorteado");
  });
  it("lets each participant draw their own after the deadline, only once", () => {
    expect(canDrawSecretSanta("inscricoes", true, false)).toBe(false);
    expect(canDrawSecretSanta("aguardando", false, false)).toBe(false);
    expect(canDrawSecretSanta("aguardando", true, false)).toBe(true);
    expect(canDrawSecretSanta("sorteado", true, false)).toBe(true);
    expect(canDrawSecretSanta("sorteado", true, true)).toBe(false);
  });
});
