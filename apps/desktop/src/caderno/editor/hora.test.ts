// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { extensoesBase } from "./extensoes";
import { mostrarAteAHora } from "./hora";

let hora: number | null = null;
vi.mock("../aula/gravador", () => ({ horaDaAula: () => hora }));
vi.mock("../aula/tocador", () => ({ assinarTocador: () => () => {}, tocadorAgora: () => null, corteAgora: () => 0, depoisDoCorte: (em: number | undefined, corte: number) => !!em && corte > 0 && em > corte }));

const novo = (html: string) => new Editor({ element: document.createElement("div"), extensions: extensoesBase(), content: html });
afterEach(() => { hora = null; });

describe("a hora da escrita", () => {
  it("fora da gravação não marca nada", () => {
    const e = novo("<p>antes</p>");
    e.commands.insertContentAt(6, " e depois");
    expect(e.getHTML()).toBe("<p>antes e depois</p>");
  });

  it("marca o parágrafo novo com a hora em que nasceu, e não muda depois", () => {
    const e = novo("<p>antes</p>");
    hora = 1000;
    e.chain().focus("end").splitBlock().run();
    expect(e.getHTML()).toBe("<p>antes</p><p></p>"); // vazio ainda não tem hora
    e.commands.insertContent("durante");
    hora = 9000;
    e.commands.insertContent(" a aula");
    expect(e.getHTML()).toBe('<p>antes</p><p data-em="1000">durante a aula</p>');
    // Enter no fim: o próximo parágrafo tem a hora dele.
    e.chain().focus("end").splitBlock().insertContent("outro").run();
    expect(e.getHTML()).toBe('<p>antes</p><p data-em="1000">durante a aula</p><p data-em="9000">outro</p>');
  });

  it("marca listas e títulos, guarda no HTML e lê de volta", () => {
    const e = novo("<ul><li><p>a</p></li></ul>");
    hora = 77;
    e.chain().setTextSelection(4).splitListItem("listItem").insertContent("b").run();
    expect(e.getHTML()).toBe('<ul><li><p>a</p></li><li><p data-em="77">b</p></li></ul><p></p>');
    hora = null;
    expect(novo('<h1 data-em="5">Sono</h1><p data-em="x">y</p>').getHTML()).toBe('<h1 data-em="5">Sono</h1><p>y</p>');
  });

  it("enquanto toca, o que veio depois fica mais claro, sem mudar o texto", () => {
    const e = novo('<p>sem hora</p><p data-em="10">um</p><p data-em="20">dois</p>'), antes = e.getHTML();
    mostrarAteAHora(e.view, 15);
    expect([...e.view.dom.querySelectorAll(".aula-depois")].map((p) => p.textContent)).toEqual(["dois"]);
    expect(e.getHTML()).toBe(antes);
    mostrarAteAHora(e.view, 0);
    expect(e.view.dom.querySelector(".aula-depois")).toBeNull();
  });

  it("desfazer continua desfazendo a escrita", () => {
    const e = novo("<p>a</p>");
    hora = 3;
    e.commands.insertContentAt(2, "bc");
    e.commands.undo();
    expect(e.getText()).toBe("a");
  });
});
