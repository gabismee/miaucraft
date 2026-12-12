import { describe, expect, it } from "vitest";
import { canReplyToTicket, supportSenderLabel } from "./support";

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