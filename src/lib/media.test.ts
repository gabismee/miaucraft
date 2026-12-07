import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload: async () => ({ error: null }) }) } },
}));

import { fitWithin, MAX_BACKGROUND_BYTES, uploadImage } from "@/lib/media";

const image = (bytes: number, type = "image/png") => ({ type, size: bytes, name: "fundo.png" }) as File;

describe("imagem de fundo do perfil", () => {
  it("aceita imagem de até 5 MB", async () => {
    await expect(uploadImage("u1", image(5 * 1024 * 1024), MAX_BACKGROUND_BYTES)).resolves.toMatch(/^u1\//);
  });
  it("recusa imagem acima de 5 MB, mesmo sendo GIF", async () => {
    await expect(uploadImage("u1", image(5 * 1024 * 1024 + 1, "image/gif"), MAX_BACKGROUND_BYTES)).rejects.toThrow("5 MB");
  });
});

describe("redução de fotos antes de enviar", () => {
  it("limita o lado maior a 1920 e mantém a proporção", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1920, height: 1440 });
  });
  it("nunca aumenta uma foto pequena", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
