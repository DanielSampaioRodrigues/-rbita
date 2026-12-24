// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import type { Forma, Texto } from "@orbita/caderno";
import { describe, expect, it } from "vitest";
import { extensoesBase } from "./editor/extensoes";
import { lerCaixa, quadroDaFoto, recorte, resolverDuvida, separar, textoDaFoto } from "./foto";

const FOTOS = [{ anexoId: "an1", largura: 1600, altura: 1200 }];

describe("texto lido da foto", () => {
  it("limpa, acha o título e liga a dúvida à foto guardada", () => {
    const r = textoDaFoto('<h1>Sono</h1><script>x()</script><p style="color:red">a <mark data-foto="1" data-caixa="10 20 30 40">hipo</mark></p>', FOTOS);
    expect(r.titulo).toBe("Sono");
    expect(r.duvidas).toBe(1);
    expect(r.html).toBe('<h1>Sono</h1><p>a <mark class="duvida-foto" data-duvida="" data-foto="an1" data-caixa="10 20 30 40">hipo</mark></p>');
  });
  it("frase inteira marcada não é dúvida, e texto solto vira parágrafo", () => {
    const r = textoDaFoto("<mark>isto aqui é uma frase longa demais</mark>", FOTOS);
    expect(r).toEqual({ html: "<p>isto aqui é uma frase longa demais</p>", titulo: "", duvidas: 0 });
  });
  it("a dúvida atravessa o editor sem virar marca-texto", () => {
    const { html } = textoDaFoto('<p>a <mark data-caixa="10 20 30 40">hipo</mark></p>', FOTOS);
    const e = new Editor({ extensions: extensoesBase(), content: html });
    expect(e.getJSON().content?.[0].content?.[1].marks).toEqual([{ type: "duvida", attrs: { foto: "an1", caixa: "10 20 30 40" } }]);
    expect(e.getHTML()).toContain('data-duvida=""');
    e.destroy();
  });
  it("resolver tira o amarelo e troca a palavra quando pedem", () => {
    const { html } = textoDaFoto("<p><mark>hipo</mark> e <mark>cortes</mark></p>", FOTOS);
    expect(resolverDuvida(resolverDuvida(html, 1, "córtex"), 0, null)).toBe("<p>hipo e córtex</p>");
    expect(resolverDuvida("<p>a</p>", 0, "b")).toBe("<p>a</p>");
  });
});

describe("pedaço da foto", () => {
  it("aceita a caixa em texto ou lista e recusa a torta", () => {
    expect(lerCaixa("10 20 30 40")).toEqual([10, 20, 30, 40]);
    expect(lerCaixa([900, 0, 300, 10])).toEqual([900, 0, 100, 10]);
    expect(lerCaixa([1, 2, 0, 4])).toBeNull();
    expect(lerCaixa("a b c d")).toBeNull();
  });
  it("mostra a palavra com folga, sem sair da foto", () => {
    const r = recorte([0, 0, 100, 50], 1600, 1200);
    expect([r.x, r.y]).toEqual([0, 0]);
    expect(r.w).toBeGreaterThan(160);
    expect(recorte(null, 1600, 1200)).toEqual({ x: 0, y: 0, w: 1600, h: 1200 });
  });
});

describe("quadro lido da foto", () => {
  let n = 0;
  const id = () => `n${++n}`, medir = (l: string, t: number) => l.length * t * 0.5;
  const q = { titulo: "", itens: [
    { id: 1, tipo: "titulo", texto: "Sono", caixa: [100, 50, 300, 80] },
    { id: 2, tipo: "caixa", texto: "aprender", caixa: [100, 300, 200, 100], cor: "azul", duvidas: [{ palavra: "aprender" }] },
    { id: 3, tipo: "caixa", texto: "dormir <já>", caixa: [500, 300, 200, 100] },
    { id: 4, tipo: "texto", texto: "linha um\nlinha dois", caixa: [100, 600, 400, 120] },
    { id: 5, tipo: "texto", texto: "sem lugar", caixa: [1, 2] },
  ], ligacoes: [{ de: 2, para: 3 }, { de: 2, para: 3 }, { de: 3, para: 99 }] };
  it("cada pedaço vira uma caixa solta, com a seta presa nas duas pontas", () => {
    const { elementos, duvidas } = quadroDaFoto(q, FOTOS, medir, id);
    const formas = elementos.filter((e): e is Forma => e.tipo === "forma"), textos = elementos.filter((e): e is Texto => e.tipo === "texto");
    expect(textos).toHaveLength(4);
    expect(formas.map((f) => f.forma)).toEqual(["retangulo", "retangulo", "seta"]);
    expect([formas[2].ligaInicio, formas[2].ligaFim]).toEqual([formas[0].id, formas[1].id]);
    expect(formas[0].grupo).toBe(textos[1].grupo);
    expect(duvidas).toBe(1);
    expect(textos[1].texto).toContain('data-foto="an1"');
    expect(textos[2].texto).toBe("<p>dormir &lt;já&gt;</p>");
    expect(textos[3].texto).toBe("<p>linha um</p><p>linha dois</p>");
    expect(textos[0].tamanho).toBeGreaterThan(textos[3].tamanho);
    // A ordem da lousa continua: o título em cima, aprender à esquerda de dormir.
    expect(textos[0].y).toBeLessThan(formas[0].y1);
    expect(formas[0].x2).toBeLessThan(formas[1].x1);
  });
  it("o que ficaria por cima se afasta", () => {
    const [a, b, c] = separar([{ x: 0, y: 0, w: 100, h: 40 }, { x: 10, y: 20, w: 100, h: 40 }, { x: 400, y: 0, w: 50, h: 50 }], 10);
    expect(b.y - (a.y + a.h)).toBeGreaterThanOrEqual(9);
    expect(c).toEqual({ x: 400, y: 0, w: 50, h: 50 });
  });
});
