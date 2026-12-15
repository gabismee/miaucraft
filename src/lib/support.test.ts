import { describe, expect, it } from "vitest";
import { canReplyToTicket, matchesSupportTicket, supportSenderLabel } from "./support";

describe("support conversations", () => {
  it("allows replies while support is in progress", () => {
    expect(canReplyToTicket("em_andamento")).toBe(true);
  });
  it("allows replies on an open request", () => {
    expect(canReplyToTicket("aberto")).toBe(true);
  });
  it("requires reopening resolved requests", () => {
    expect(canReplyToTicket("resolvido")).toBe(false);
  });
  it("does not allow replying to unknown states", () => {
    expect(canReplyToTicket("other")).toBe(false);
  });
});

describe("support sender privacy", () => {
  it("shows the sender name to an ADM", () => {
    expect(supportSenderLabel("admin", "Gabriela")).toBe("Gabriela");
  });
  it("does not show the sender name to a moderator", () => {
    expect(supportSenderLabel("moderator", "Gabriela")).toBe("Solicitante");
  });
  it("does not show the sender name to another member", () => {
    expect(supportSenderLabel("user", "Gabriela")).toBe("Solicitante");
  });
  it("identifies the viewer's own messages without revealing a name", () => {
    expect(supportSenderLabel("user", "Gabriela", false, true)).toBe("Solicitante (você)");
  });
});

describe("support history", () => {
  const ticket = { status: "resolvido", title: "Ajuda na entrada", description: "Não consigo entrar", author_name: "Gabriela" };
  it("includes resolved support in history", () => {
    expect(matchesSupportTicket(ticket, "historico", "")).toBe(true);
    expect(matchesSupportTicket({ ...ticket, status: "em_andamento" }, "historico", "")).toBe(false);
    expect(matchesSupportTicket({ ...ticket, status: "aberto" }, "historico", "")).toBe(false);
  });
  it("keeps resolved support out of open requests but available in all requests", () => {
    expect(matchesSupportTicket(ticket, "abertos", "")).toBe(false);
    expect(matchesSupportTicket(ticket, "todos", "")).toBe(true);
  });
  it("finds past support by the sender name returned to the ADM", () => {
    expect(matchesSupportTicket(ticket, "historico", "  GABRIELA ")).toBe(true);
    expect(matchesSupportTicket(ticket, "historico", "Nih")).toBe(false);
  });
  it("cannot search an identity masked by the protected function", () => {
    expect(matchesSupportTicket({ ...ticket, author_name: null }, "historico", "Gabriela")).toBe(false);
  });
});