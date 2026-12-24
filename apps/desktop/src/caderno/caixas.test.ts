import type { Elemento, Forma, Texto } from "@orbita/caderno";
import { describe, expect, it } from "vitest";
import { assentarTexto, caixaDe, centrarNaForma, escreverNaForma, ligarCaixas, novaCaixa } from "./caixas";
import { ajustarConectores } from "./edicao";

let n = 0;
const id = () => `n${++n}`;
const M = { altura: () => 30, largura: () => 80 };
const ret = (i: string, x: number, y: number, extra: Partial<Forma> = {}): Forma => ({ tipo: "forma", id: i, forma: "retangulo", x1: x, y1: y, x2: x + 200, y2: y + 80, cor: "#123456", espessura: 3, ...extra });
const tx = (i: string, x: number, y: number, extra: Partial<Texto> = {}): Texto => ({ tipo: "texto", id: i, x, y, largura: 300, texto: "<p>oi</p>", cor: "#000000", tamanho: 20, ...extra });

describe("caixas do quadro", () => {
  it("reconhece texto, forma fechada e a forma com o texto dela; seta e mistura não são caixa", () => {
    expect(caixaDe([tx("a", 0, 0)], ["a"])?.base.id).toBe("a");
    expect(caixaDe([ret("a", 0, 0, { grupo: "g" }), tx("b", 10, 10, { grupo: "g" })], ["a", "b"])).toMatchObject({ base: { id: "a" }, texto: { id: "b" } });
    expect(caixaDe([ret("a", 0, 0, { forma: "seta" })], ["a"])).toBeNull();
    expect(caixaDe([ret("a", 0, 0), tx("b", 10, 10)], ["a", "b"])).toBeNull();
    expect(caixaDe([], ["a"])).toBeNull();
  });

  it("escrever numa forma cria o texto no meio, no mesmo grupo; de novo, abre o mesmo", () => {
    const r = escreverNaForma([ret("a", 0, 0)], "a", 20, M, id)!;
    const t = r.elementos.find((e) => e.id === r.texto) as Texto;
    expect(t.x + t.largura / 2).toBeCloseTo(100);
    expect(t.grupo).toBe(r.elementos.find((e) => e.id === "a")!.grupo);
    expect(escreverNaForma(r.elementos, "a", 20, M, id)!.texto).toBe(r.texto);
  });

  it("texto que já estava solto dentro da forma é o que abre", () => {
    const r = escreverNaForma([ret("a", 0, 0), tx("b", 40, 20)], "a", 20, M, id)!;
    expect(r.texto).toBe("b");
    expect(new Set(r.elementos.map((e) => e.grupo)).size).toBe(1);
  });

  it("texto comprido: a forma cresce e ele fica no meio", () => {
    const els: Elemento[] = [ret("a", 0, 0, { grupo: "g" }), tx("b", 10, 5, { grupo: "g", largura: 180 })];
    const r = centrarNaForma(els, "b", { ...M, altura: () => 120 });
    const f = r[0] as Forma, t = r[1] as Texto;
    expect(f.y2 - f.y1).toBeCloseTo(136);
    expect(t.y + 60).toBeCloseTo((f.y1 + f.y2) / 2);
    expect(centrarNaForma(r, "b", { ...M, altura: () => 120 })).toBe(r);
  });

  it("a próxima caixa nasce do lado pedido, igual e ligada por uma seta", () => {
    const r = novaCaixa([ret("a", 0, 0)], ["a"], "direita", M, 20, id)!;
    const f = r.elementos.find((e) => e.id === r.ids[0]) as Forma, s = r.elementos.find((e) => e.id === r.seta) as Forma;
    expect([f.x1, f.y1, f.x2 - f.x1]).toEqual([310, 0, 200]);
    expect(f.cor).toBe("#123456");
    expect([s.ligaInicio, s.ligaFim]).toEqual(["a", f.id]);
    const presa = ajustarConectores(r.elementos, M).find((e) => e.id === r.seta) as Forma;
    expect(presa.x1).toBeGreaterThan(200);
    expect(presa.x2).toBeLessThan(310);
  });

  it("de uma caixa que cresceu por causa do texto, a próxima sai com altura de uma linha", () => {
    const r = novaCaixa([ret("a", 0, 0, { grupo: "g", y2: 180 }), tx("b", 10, 5, { grupo: "g" })], ["a", "b"], "baixo", { ...M, altura: () => 164 }, 20, id)!;
    const f = r.elementos.find((e) => e.id === r.ids[0]) as Forma;
    expect([f.y1, f.y2 - f.y1]).toEqual([270, 82]);
  });

  it("com o lugar ocupado, procura ao lado em vez de cair por cima", () => {
    const r = novaCaixa([ret("a", 0, 0), ret("b", 310, 0)], ["a"], "direita", M, 20, id)!;
    const f = r.elementos.find((e) => e.id === r.ids[0]) as Forma;
    expect(Math.abs(f.y1)).toBeGreaterThanOrEqual(92);
  });

  it("solta num ponto escolhido, nasce ali", () => {
    const r = novaCaixa([ret("a", 0, 0)], ["a"], "baixo", M, 20, id, { x: 900, y: 700 })!;
    const f = r.elementos.find((e) => e.id === r.ids[0]) as Forma;
    expect([(f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2]).toEqual([900, 700]);
  });

  it("texto solto à esquerda encosta pelo lado direito", () => {
    const r = assentarTexto([tx("a", 0, 0)], "a", "esquerda", { x0: 0, y0: 0, x1: 200, y1: 60 }, M);
    expect((r[0] as Texto).x + 80).toBeCloseTo(200, -1);
  });

  it("liga duas caixas uma vez só, pelo texto ou pela forma", () => {
    const els: Elemento[] = [ret("a", 0, 0), ret("b", 400, 0, { grupo: "g" }), tx("c", 410, 10, { grupo: "g" })];
    const r = ligarCaixas(els, "a", "c", id);
    expect(r.at(-1)).toMatchObject({ forma: "seta", ligaInicio: "a", ligaFim: "b" });
    expect(ligarCaixas(r, "b", "a", id)).toBe(r);
    expect(ligarCaixas(r, "a", "a", id)).toBe(r);
  });
});
