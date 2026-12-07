import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { canDeleteSticker, centerSquare, clampCrop, MAX_STICKER_BYTES, MAX_STICKER_NAME, savedByLabel, zoomCrop } from "@/lib/stickers";

describe("stickers", () => {
  it("são quadrados: corta o centro da imagem pelo lado menor", () => {
    expect(centerSquare(800, 600)).toEqual({ x: 100, y: 0, side: 600 });
    expect(centerSquare(300, 900)).toEqual({ x: 0, y: 300, side: 300 });
  });
  it("mostra quantos membros salvaram", () => {
    expect(savedByLabel(1)).toBe("1 membro salvou");
    expect(savedByLabel(7)).toBe("7 membros salvaram");
  });
  it("o corte é sempre 1:1 e nunca sai da imagem", () => {
    expect(clampCrop(800, 600, { x: 500, y: -40, side: 900 })).toEqual({ x: 200, y: 0, side: 600 });
    expect(zoomCrop(800, 600, { x: 100, y: 0, side: 600 }, 2)).toEqual({ x: 250, y: 150, side: 300 });
  });
  it("só quem criou pode excluir o sticker", () => {
    expect(canDeleteSticker("maria", { author_id: "maria" })).toBe(true);
    expect(canDeleteSticker("joao", { author_id: "maria" })).toBe(false);
    expect(canDeleteSticker(undefined, { author_id: "maria" })).toBe(false);
  });
  it("o nome tem no máximo 30 letras", () => {
    expect(MAX_STICKER_NAME).toBe(30);
  });
  it("têm no máximo 2 MB", () => {
    expect(MAX_STICKER_BYTES).toBe(2 * 1024 * 1024);
  });
});
