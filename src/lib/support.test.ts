import { describe, expect, it } from "vitest";
import { canReplyToTicket } from "./support";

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