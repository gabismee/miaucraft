import { describe, expect, it } from "vitest";
import { flagImageUrl, isKnownFlag, MAX_FLAGS, prideBackground, toggleFlag } from "./profile-extras";

describe("bandeiras do perfil", () => {
  it("o perfil aceita no máximo 3 bandeiras", () => {
    expect(MAX_FLAGS).toBe(3);
    const three = ["BR", "pride:trans", "PT"];
    expect(toggleFlag(three, "JP")).toEqual(three);
  });
  it("dá para misturar bandeira de país e LGBT, e tirar uma já escolhida", () => {
    expect(toggleFlag(["BR"], "pride:arco-iris")).toEqual(["BR", "pride:arco-iris"]);
    expect(toggleFlag(["BR", "pride:bi"], "BR")).toEqual(["pride:bi"]);
  });
  it("bandeira desconhecida não entra", () => {
    expect(toggleFlag([], "pride:inventada")).toEqual([]);
    expect(prideBackground("pride:inventada")).toBeNull();
  });
  it("tem bandeiras dos estados do Brasil e a demissexual", () => {
    expect(toggleFlag([], "BR-SP")).toEqual(["BR-SP"]);
    expect(flagImageUrl("BR-RJ")).toContain("/RJ.png");
    expect(isKnownFlag("BR-XX")).toBe(false);
    expect(prideBackground("pride:demissexual")).not.toBeNull();
  });
});
