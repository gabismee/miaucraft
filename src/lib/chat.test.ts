import { describe, expect, it } from "vitest";
import { activeMention, DELETED_VISIBLE_MS, isShownInChat, mentionedIds, REACTIONS, typingText } from "./chat";

const members = [
  { id: "1", display_name: "Ana" },
  { id: "2", display_name: "Anabela" },
  { id: "3", display_name: "Rei do Ferro" },
];

describe("chat", () => {
  it("marca com @ só os membros citados", () => {
    expect(mentionedIds("oi @Anabela e @Rei do Ferro!", members)).toEqual(["2", "3"]);
    expect(mentionedIds("oi @Ana, tudo bem?", members)).toEqual(["1"]);
    expect(mentionedIds("meu email é a@Ana2", members)).toEqual([]);
  });
  it("abre a lista de membros ao digitar @", () => {
    expect(activeMention("oi @an", 6)).toEqual({ start: 3, query: "an" });
    expect(activeMention("oi an", 5)).toBeNull();
  });
  it("mostra quem está digitando", () => {
    expect(typingText([])).toBe("");
    expect(typingText(["Ana"])).toBe("Ana está digitando…");
    expect(typingText(["Ana", "Bia"])).toBe("Ana e Bia estão digitando…");
  });
  it("tem 6 reações disponíveis", () => {
    expect(REACTIONS).toHaveLength(6);
  });
});

describe("deleted messages", () => {
  it("leave the chat 5 seconds after being deleted", () => {
    expect(DELETED_VISIBLE_MS).toBe(5000);
    expect(isShownInChat({ id: "a", deleted: true }, ["a"])).toBe(true);
    expect(isShownInChat({ id: "a", deleted: true }, [])).toBe(false);
    expect(isShownInChat({ id: "a", deleted: false }, [])).toBe(true);
  });
});
