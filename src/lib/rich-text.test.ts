import { describe, expect, it } from "vitest";
import { colorKey, parseRich, plainText, POST_MAX_CHARS, toMarkup } from "./rich-text";

describe("formatação das publicações", () => {
  it("guarda negrito, itálico e cor do texto selecionado", () => {
    expect(parseRich("oi [b]forte[/b] [i]torto[/i] [c=rosa]rosa[/c]")).toEqual([
      { text: "oi ", bold: false, italic: false, color: null, level: null, img: null },
      { text: "forte", bold: true, italic: false, color: null, level: null, img: null },
      { text: " ", bold: false, italic: false, color: null, level: null, img: null },
      { text: "torto", bold: false, italic: true, color: null, level: null, img: null },
      { text: " ", bold: false, italic: false, color: null, level: null, img: null },
      { text: "rosa", bold: false, italic: false, color: "rosa", level: null, img: null },
    ]);
  });
  it("salvar e abrir de novo mantém a formatação", () => {
    const markup = "[c=azul][b][i]tudo junto[/i][/b][/c] e normal";
    expect(toMarkup(parseRich(markup))).toBe(markup);
  });
  it("cor fora da paleta fica como texto comum", () => {
    expect(plainText("[c=preto]oi[/c]")).toBe("[c=preto]oi");
    expect(colorKey("rgb(214, 51, 108)")).toBe("rosa");
  });
  it("aceita qualquer cor escolhida no seletor de cores", () => {
    expect(colorKey("rgb(18, 52, 86)")).toBe("#123456");
    expect(parseRich("[c=#123456]oi[/c]")).toEqual([{ text: "oi", bold: false, italic: false, color: "#123456", level: null, img: null }]);
    expect(plainText("[c=#12345]oi")).toBe("[c=#12345]oi");
  });
  it("cada publicação tem no máximo 500 letras", () => {
    expect(POST_MAX_CHARS).toBe(500);
  });
  it("texto sem formatação continua igual", () => {
    expect(plainText("Minha casa nova!\nOlha só")).toBe("Minha casa nova!\nOlha só");
  });
});
