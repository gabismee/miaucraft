import { describe, expect, it } from "vitest";
import { colorKey, parseRich, plainText, toMarkup } from "./rich-text";

describe("formatação das publicações", () => {
  it("guarda negrito, itálico e cor do texto selecionado", () => {
    expect(parseRich("oi [b]forte[/b] [i]torto[/i] [c=rosa]rosa[/c]")).toEqual([
      { text: "oi ", bold: false, italic: false, color: null },
      { text: "forte", bold: true, italic: false, color: null },
      { text: " ", bold: false, italic: false, color: null },
      { text: "torto", bold: false, italic: true, color: null },
      { text: " ", bold: false, italic: false, color: null },
      { text: "rosa", bold: false, italic: false, color: "rosa" },
    ]);
  });
  it("salvar e abrir de novo mantém a formatação", () => {
    const markup = "[c=azul][b][i]tudo junto[/i][/b][/c] e normal";
    expect(toMarkup(parseRich(markup))).toBe(markup);
  });
  it("cor fora da paleta fica como texto comum", () => {
    expect(plainText("[c=preto]oi[/c]")).toBe("[c=preto]oi");
    expect(colorKey("rgb(214, 51, 108)")).toBe("rosa");
    expect(colorKey("#123456")).toBeNull();
  });
  it("texto sem formatação continua igual", () => {
    expect(plainText("Minha casa nova!\nOlha só")).toBe("Minha casa nova!\nOlha só");
  });
});
