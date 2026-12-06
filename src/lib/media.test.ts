import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload: async () => ({ error: null }) }) } },
}));

import { MAX_BACKGROUND_BYTES, uploadImage } from "@/lib/media";

const image = (bytes: number, type = "image/png") => ({ type, size: bytes, name: "fundo.png" }) as File;

describe("imagem de fundo do perfil", () => {
  it("aceita imagem de até 5 MB", async () => {
    await expect(uploadImage("u1", image(5 * 1024 * 1024), MAX_BACKGROUND_BYTES)).resolves.toMatch(/^u1\//);
  });
  it("recusa imagem acima de 5 MB, mesmo sendo GIF", async () => {
    await expect(uploadImage("u1", image(5 * 1024 * 1024 + 1, "image/gif"), MAX_BACKGROUND_BYTES)).rejects.toThrow("5 MB");
  });
});
