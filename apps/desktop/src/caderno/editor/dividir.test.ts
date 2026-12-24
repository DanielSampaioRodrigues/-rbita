import { describe, expect, it } from "vitest";
import { dividir, type BlocoMedido } from "./dividir";

/** Parágrafo de `n` linhas de 20 px, a partir de `topo`. */
const par = (pos: number, topo: number, n: number, extra: Partial<BlocoMedido> = {}): BlocoMedido => ({
  pos, topo, base: topo + n * 20, tipo: "texto",
  linhas: () => Array.from({ length: n }, (_, i) => ({ topo: topo + i * 20, base: topo + (i + 1) * 20, pos: pos + 1 + i * 10 })), ...extra,
});

describe("dividir o texto em páginas", () => {
  it("cabe numa página só", () => {
    expect(dividir([par(0, 0, 3), par(40, 60, 2)], 200)).toEqual({ quebras: [], alturas: [200] });
  });
  it("corta o parágrafo entre as linhas", () => {
    const r = dividir([par(0, 0, 14)], 200);
    expect(r.quebras).toEqual([{ pos: 101, onde: "linha", sobra: 0 }]);
  });
  it("não deixa uma linha sozinha no alto da página seguinte", () => {
    // 11 linhas numa página de 10: ficam 9 e vão 2.
    expect(dividir([par(0, 0, 11)], 200).quebras).toEqual([{ pos: 91, onde: "linha", sobra: 20 }]);
  });
  it("não deixa uma linha sozinha no pé da página", () => {
    const r = dividir([par(0, 0, 9), par(100, 180, 6)], 200);
    expect(r.quebras).toEqual([{ pos: 100, onde: "bloco", sobra: 20 }]);
  });
  it("o título vai junto com o texto dele", () => {
    const r = dividir([par(0, 0, 7), { pos: 80, topo: 140, base: 170, tipo: "titulo" }, par(90, 170, 6)], 200);
    expect(r.quebras).toEqual([{ pos: 80, onde: "bloco", sobra: 60 }]);
  });
  it("parágrafo maior que uma página corta quantas vezes precisar", () => {
    const r = dividir([par(0, 0, 35)], 200);
    expect(r.quebras.map((q) => q.pos)).toEqual([101, 201, 301]);
    expect(r.alturas).toHaveLength(4);
  });
  it("quebra pedida e capa começam página nova", () => {
    const r = dividir([{ pos: 0, topo: 0, base: 200, tipo: "folha" }, par(50, 200, 2), par(90, 240, 2, { antes: true })], 200);
    expect(r.quebras).toEqual([{ pos: 50, onde: "bloco", sobra: 0 }, { pos: 90, onde: "bloco", sobra: 160 }]);
  });
  it("tabela corta entre as linhas dela, e o que é maior que a página não prende a conta", () => {
    const f = (pos: number, topo: number): BlocoMedido => ({ pos, topo, base: topo + 90, tipo: "fileira" });
    expect(dividir([f(1, 0), f(5, 90), f(9, 180)], 200).quebras).toEqual([{ pos: 9, onde: "fileira", sobra: 20 }]);
    const r = dividir([par(0, 0, 2), { pos: 30, topo: 40, base: 540, tipo: "inteiro" }, par(31, 540, 2)], 200);
    expect(r.quebras.map((q) => q.pos)).toEqual([30, 31]);
    expect(r.alturas[1]).toBe(500);
  });
  it("título que não cabe sozinho não entra em laço", () => {
    const r = dividir([{ pos: 0, topo: 0, base: 30, tipo: "titulo" }, { pos: 9, topo: 30, base: 60, tipo: "titulo" }, par(20, 60, 12)], 80);
    expect(r.quebras.length).toBeGreaterThan(1);
    expect(r.quebras.length).toBeLessThan(8);
  });
});
