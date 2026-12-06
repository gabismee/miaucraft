import { describe, expect, it } from "vitest";
import { canManageMembers, canModerate, canPostEvents, topRole } from "./permissions";

describe("permissões por cargo", () => {
  it("ADM pode banir, aceitar e recusar membros", () => {
    expect(canManageMembers("admin")).toBe(true);
  });
  it("membro comum e moderador não gerenciam membros", () => {
    expect(canManageMembers("user")).toBe(false);
    expect(canManageMembers("moderator")).toBe(false);
  });
  it("ADM e moderador moderam os chats; membro comum não", () => {
    expect(canModerate("admin")).toBe(true);
    expect(canModerate("moderator")).toBe(true);
    expect(canModerate("user")).toBe(false);
  });
  it("só ADM publica eventos do servidor", () => {
    expect(canPostEvents("admin")).toBe(true);
    expect(canPostEvents("moderator")).toBe(false);
    expect(canPostEvents("user")).toBe(false);
  });
  it("quem não tem cargo é membro comum", () => {
    expect(topRole([])).toBe("user");
    expect(topRole(["moderator", "admin"])).toBe("admin");
  });
});
