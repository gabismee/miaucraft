import { describe, expect, it } from "vitest";
import { logGroupOf, logText } from "@/lib/admin-log";

describe("log da administração", () => {
  it("diz quem foi aceito, recusado e banido", () => {
    expect(logText({ action: "member_approved", target: "Ana", detail: "pending" }).text).toBe("aceitou Ana no site");
    expect(logText({ action: "member_rejected", target: "Ana", detail: "pending" }).text).toBe("recusou o pedido de entrada de Ana");
    expect(logText({ action: "member_banned", target: "Ana", detail: "approved" }).text).toBe("baniu Ana");
  });
  it("aceitar quem estava banido aparece como desbanir", () => {
    expect(logText({ action: "member_approved", target: "Ana", detail: "banned" }).text).toBe("desbaniu Ana");
  });
  it("mostra a mudança de cargo", () => {
    expect(logText({ action: "role_admin", target: "Ana", detail: "" }).text).toBe("colocou Ana como ADM");
    expect(logText({ action: "role_user", target: "Ana", detail: "" }).text).toBe("tirou o cargo de Ana");
  });
  it("mostra o que foi apagado, sem as marcas de formatação", () => {
    const entry = logText({ action: "delete_post", target: "Ana", detail: "[b]oi[/b]" });
    expect(entry.text).toBe("apagou um post de Ana");
    expect(entry.quote).not.toContain("[");
  });
});

describe("filtro do log por tipo de ação", () => {
  it("banir fica em entrada, banimento e remoção", () => {
    expect(logGroupOf("member_banned")).toBe("membros");
  });
  it("apagar um post fica em conteúdo apagado", () => {
    expect(logGroupOf("delete_post")).toBe("apagados");
  });
  it("criar evento fica em avisos e eventos", () => {
    expect(logGroupOf("event_created")).toBe("avisos");
  });
});
