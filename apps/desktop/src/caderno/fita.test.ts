// @vitest-environment jsdom
// A fita de estudo: o arrasto vira faixa ou bloco, e no texto o que está coberto se mostra e se cobre.
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import type { Forma } from "@orbita/caderno";
import { extensoesBase } from "./editor/extensoes";
import { trechosCobertos } from "./editor/coberto";
import { alternarFita, fitaDoArrasto, fitaLevantada, mostrarTodas } from "./fita";

const forma = (x1: number, y1: number, x2: number, y2: number): Forma => ({ tipo: "forma", id: "f", forma: "retangulo", x1, y1, x2, y2, cor: "#d3b183", espessura: 1 });

describe("fita no desenho", () => {
  it("passar por cima de uma linha faz uma faixa na altura da letra", () => {
    const f = fitaDoArrasto(forma(300, 104, 100, 96));
    expect([f.x1, f.x2, f.y1, f.y2]).toEqual([100, 300, 81, 119]);
  });
  it("arrastar na diagonal cobre o bloco todo", () => {
    const f = fitaDoArrasto(forma(100, 200, 300, 100));
    expect([f.x1, f.x2, f.y1, f.y2]).toEqual([100, 300, 100, 200]);
  });
  it("um toque levanta, outro cobre, e dá para mudar todas de uma vez", () => {
    alternarFita("a");
    expect(fitaLevantada("a")).toBe(true);
    alternarFita("a");
    expect(fitaLevantada("a")).toBe(false);
    mostrarTodas(true, ["a", "b"]);
    expect([fitaLevantada("a"), fitaLevantada("b")]).toEqual([true, true]);
    mostrarTodas(false, ["a", "b"]);
    expect(fitaLevantada("b")).toBe(false);
  });
});

describe("fita no texto", () => {
  const abrir = () => new Editor({ element: document.createElement("div"), extensions: extensoesBase(), content: '<p>Quem guarda? <span data-coberto="">O <strong>hipocampo</strong></span>.</p>' });
  const cobertos = (e: Editor) => e.view.dom.querySelectorAll(".fita-texto:not(.vista)").length;
  it("abre coberto, e um negrito no meio continua sendo um trecho só", () => {
    const e = abrir();
    expect(trechosCobertos(e.state.doc)).toHaveLength(1);
    expect(cobertos(e)).toBeGreaterThan(0);
    e.destroy();
  });
  it("mostrar e cobrir tudo não muda o texto guardado", () => {
    const e = abrir(), antes = e.getHTML();
    mostrarTodas(true, []);
    expect(cobertos(e)).toBe(0);
    mostrarTodas(false, []);
    expect(cobertos(e)).toBeGreaterThan(0);
    expect(e.getHTML()).toBe(antes);
    e.destroy();
  });
  it("com o cursor dentro, aparece; ao sair, cobre", () => {
    const e = abrir(), { from } = trechosCobertos(e.state.doc)[0];
    e.commands.setTextSelection(from + 3);
    expect(cobertos(e)).toBe(0);
    e.commands.setTextSelection(2);
    expect(cobertos(e)).toBeGreaterThan(0);
    e.destroy();
  });
});
