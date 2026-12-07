import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { entryScreen } from "@/lib/me";

describe("entrada no site", () => {
  it("quem ainda não foi aprovado fica esperando", () => {
    expect(entryScreen({ status: "pending", welcomed_at: null })).toBe("waiting");
    expect(entryScreen({ status: "banned", welcomed_at: "2026-12-01T00:00:00Z" })).toBe("waiting");
    expect(entryScreen(null)).toBe("waiting");
  });
  it("depois de aprovado vê o aviso de boas-vindas antes de entrar", () => {
    expect(entryScreen({ status: "approved", welcomed_at: null })).toBe("welcome");
  });
  it("depois de clicar em Vamos lá! entra direto", () => {
    expect(entryScreen({ status: "approved", welcomed_at: "2026-12-07T00:00:00Z" })).toBe("app");
  });
});
