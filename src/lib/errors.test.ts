import { describe, expect, it } from "vitest";
import { friendlyError } from "@/lib/errors";

describe("mensagens de erro", () => {
  it("explica falta de permissão em português", () => {
    expect(friendlyError(new Error('new row violates row-level security policy for table "posts"'))).toBe("Você não tem permissão para fazer isso.");
  });
  it("explica falta de internet", () => {
    expect(friendlyError(new Error("TypeError: Failed to fetch"))).toBe("Sem conexão. Confira a internet e tente de novo.");
  });
  it("mantém as mensagens que já estão em português", () => {
    expect(friendlyError(new Error("A imagem precisa ter no máximo 5 MB."))).toBe("A imagem precisa ter no máximo 5 MB.");
  });
});
