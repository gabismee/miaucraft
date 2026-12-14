import { describe, expect, it } from "vitest";
import { newRecoveryCode, recoveryHash, recoveryPassword, recoveryRequest } from "./password-recovery";

describe("recuperação sem e-mail", () => {
  it("aceita nick e informação de identidade sem pedir e-mail", () => {
    expect(recoveryRequest({ nick: "Membro", details: "Meu nick no Minecraft é membro123." }).nick).toBe("membro");
  });
  it("exige informação para o ADM confirmar a identidade", () => {
    expect(() => recoveryRequest({ nick: "membro", details: "oi" })).toThrow();
  });
  it("recusa nick maior que 24 caracteres", () => {
    expect(() => recoveryRequest({ nick: "a".repeat(25), details: "Identidade para confirmar." })).toThrow();
  });
  it("recusa senha com menos de oito caracteres", () => {
    expect(() => recoveryPassword({ nick: "membro", code: "a".repeat(32), password: "1234567" })).toThrow();
  });
  it("recusa código fora do formato secreto", () => {
    expect(() => recoveryPassword({ nick: "membro", code: "1234", password: "NovaSenha123" })).toThrow();
  });
  it("gera códigos de 128 bits e armazena apenas seu resumo", async () => {
    const code = newRecoveryCode();
    expect(code).toMatch(/^[a-f0-9]{32}$/);
    expect(await recoveryHash(code)).toMatch(/^[a-f0-9]{64}$/);
    expect(await recoveryHash("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});