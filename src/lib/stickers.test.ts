import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { centerSquare, MAX_STICKER_BYTES, savedByLabel } from "@/lib/stickers";

describe("stickers", () => {
  it("são quadrados: corta o centro da imagem pelo lado menor", () => {
    expect(centerSquare(800, 600)).toEqual({ x: 100, y: 0, side: 600 });
    expect(centerSquare(300, 900)).toEqual({ x: 0, y: 300, side: 300 });
  });
  it("mostra quantos membros salvaram", () => {
    expect(savedByLabel(1)).toBe("1 membro salvou");
    expect(savedByLabel(7)).toBe("7 membros salvaram");
  });
  it("têm no máximo 2 MB", () => {
    expect(MAX_STICKER_BYTES).toBe(2 * 1024 * 1024);
  });
});
