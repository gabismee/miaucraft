import { describe, expect, it } from "vitest";
import { canChooseCommunityAdmins, canManageCommunity, canPinMessages, sortMembers, wantsChatAlert } from "./communities";
import { canAwardMedals, canManageMembers, canModerate, canPostAnnouncements, canPostEvents, canWriteOnWall, topRole } from "./permissions";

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
  it("só ADM publica, edita e apaga avisos", () => {
    expect(canPostAnnouncements("admin")).toBe(true);
    expect(canPostAnnouncements("moderator")).toBe(false);
    expect(canPostAnnouncements("user")).toBe(false);
  });
  it("quem não tem cargo é membro comum", () => {
    expect(topRole([])).toBe("user");
    expect(topRole(["moderator", "admin"])).toBe("admin");
  });
  it("só ADM entrega ou retira uma medalha do perfil", () => {
    expect(canAwardMedals("admin")).toBe(true);
    expect(canAwardMedals("moderator")).toBe(false);
    expect(canAwardMedals("user")).toBe(false);
  });
});

describe("quem escreve no mural do perfil", () => {
  const visitor = { isOwner: false, follows: false };
  const follower = { isOwner: false, follows: true };
  const owner = { isOwner: true, follows: false };
  it("mural público: qualquer membro escreve", () => {
    expect(canWriteOnWall("public", visitor)).toBe(true);
  });
  it("mural de seguidores: só quem segue escreve", () => {
    expect(canWriteOnWall("followers", follower)).toBe(true);
    expect(canWriteOnWall("followers", visitor)).toBe(false);
  });
  it("mural privado: ninguém escreve, nem seguidores", () => {
    expect(canWriteOnWall("private", visitor)).toBe(false);
    expect(canWriteOnWall("private", follower)).toBe(false);
  });
  it("o dono do perfil sempre pode responder no próprio mural", () => {
    expect(canWriteOnWall("private", owner)).toBe(true);
  });
});

describe("admins de cada comunidade", () => {
  it("quem criou, admin da comunidade e a moderação do site moderam ali; membro comum não", () => {
    expect(canManageCommunity({ staff: false, isCreator: true, communityRole: "member" })).toBe(true);
    expect(canManageCommunity({ staff: false, isCreator: false, communityRole: "admin" })).toBe(true);
    expect(canManageCommunity({ staff: true, isCreator: false, communityRole: null })).toBe(true);
    expect(canManageCommunity({ staff: false, isCreator: false, communityRole: "member" })).toBe(false);
  });
  it("só ADM (do site ou da comunidade) ou quem criou a comunidade fixa mensagens", () => {
    expect(canPinMessages({ siteAdmin: true, isCreator: false, communityRole: null })).toBe(true);
    expect(canPinMessages({ siteAdmin: false, isCreator: true, communityRole: "member" })).toBe(true);
    expect(canPinMessages({ siteAdmin: false, isCreator: false, communityRole: "admin" })).toBe(true);
    expect(canPinMessages({ siteAdmin: false, isCreator: false, communityRole: "member" })).toBe(false);
  });
  it("só quem criou a comunidade (ou a moderação do site) escolhe os admins dela", () => {
    expect(canChooseCommunityAdmins({ staff: false, isCreator: true })).toBe(true);
    expect(canChooseCommunityAdmins({ staff: false, isCreator: false })).toBe(false);
  });
  it("comunidade silenciada não avisa de mensagem nova; as outras continuam avisando", () => {
    const base = { joined: ["a", "b"], muted: ["a"], alertsOff: false, openPath: "/feed" };
    expect(wantsChatAlert({ ...base, communityId: "a" })).toBe(false);
    expect(wantsChatAlert({ ...base, communityId: "b" })).toBe(true);
  });
  it("a lista de membros mostra quem está online primeiro", () => {
    const m = (user_id: string, role = "member") => ({ user_id, role, profile: { display_name: user_id } });
    const list = sortMembers([m("zeca"), m("ana"), m("bia", "admin")], new Set(["zeca"]), "ana");
    expect(list.map((x) => x.user_id)).toEqual(["zeca", "ana", "bia"]);
  });
});
