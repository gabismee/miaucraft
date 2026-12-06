import { describe, expect, it } from "vitest";
import { toggleMuted } from "./notifications";

describe("escolha de notificações", () => {
  it("desligar um tipo o coloca na lista de silenciados, sem repetir", () => {
    expect(toggleMuted(["like"], "like", false)).toEqual(["like"]);
    expect(toggleMuted(["like"], "wall", false)).toEqual(["like", "wall"]);
  });
  it("ligar de novo tira da lista", () => {
    expect(toggleMuted(["like", "wall"], "like", true)).toEqual(["wall"]);
  });
});
