// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { extensoesBase } from "./extensoes";
import { parteEm, partesDoTexto } from "./partes";

let editor: Editor | null = null;
afterEach(() => { editor?.destroy(); editor = null; });
const abrir = (html: string) => (editor = new Editor({ extensions: extensoesBase(), content: html }));

describe("partes do texto", () => {
  it("são os títulos escritos, na ordem e com o nível", () => {
    const e = abrir("<h1>Memória</h1><p>x</p><h2>De trabalho</h2><p>y</p><h1></h1><h1>Fim</h1>");
    expect(partesDoTexto(e as never).map((p) => [p.nivel, p.texto])).toEqual([[1, "Memória"], [2, "De trabalho"], [1, "Fim"]]);
  });
  it("a parte atual é a última que começou antes", () => {
    const partes = partesDoTexto(abrir("<p>antes</p><h1>Um</h1><p>texto</p><h1>Dois</h1><p>texto</p>") as never);
    expect(parteEm(partes, 2)).toBe(-1);
    expect(parteEm(partes, partes[0].pos + 5)).toBe(0);
    expect(parteEm(partes, partes[1].pos)).toBe(1);
  });
});
