// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO } from "../caderno/editor/estilos";
import { gerarDocx } from "./docx";
import { markdown, textoSimples } from "./documento";
import { nomeDeArquivo } from "./entregar";
import { escolherFamilia, familiasDaPilha } from "./fontesPdf";
import { anguloDoDegrade, separarCamadas } from "./fundos";
import { pedacos, semMarcas } from "./folha";
import { caminhoDeElemento, caminhoRetangulo, compor, lerCor, lerRaio } from "./medir";
import { caminhoEmPdf, gerarPdf } from "./pdf";

describe("exportar: traços direto no PDF", () => {
  it("escreve reta, curva e fecho com duas casas", () => {
    expect(caminhoEmPdf("M1.23456 2L10 20C1 2 3 4 5 6Z")).toBe("1.23 2 m\n10 20 l\n1 2 3 4 5 6 c\nh");
  });
  it("curva de um ponto vira a de dois; quase reta vira reta", () => {
    expect(caminhoEmPdf("M0 0Q30 30 60 0")).toBe("0 0 m\n20 20 40 20 60 0 c");
    expect(caminhoEmPdf("M0 0 Q 5 0.02 10 0")).toBe("0 0 m\n10 0 l");
  });
  it("junta retas na mesma direção, mas não a volta", () => {
    expect(caminhoEmPdf("M0 0L1 0L2 0L3 0L3 5")).toBe("0 0 m\n3 0 l\n3 5 l");
    expect(caminhoEmPdf("M0 0L10 0L4 0")).toBe("0 0 m\n10 0 l\n4 0 l");
  });
  it("o que não conhece fica com a biblioteca", () => {
    expect(caminhoEmPdf("M0 0A5 5 0 0 1 10 10")).toBeNull();
    expect(caminhoEmPdf("m0 0l5 5")).toBeNull();
  });
});

describe("exportar: contas da medição", () => {
  it("lê as cores do CSS calculado", () => {
    expect(lerCor("rgb(255, 0, 0)")).toEqual({ r: 1, g: 0, b: 0, a: 1 });
    expect(lerCor("rgba(0, 0, 0, 0.5)").a).toBe(0.5);
    expect(lerCor("color(srgb 0.5 0.25 1 / 50%)")).toEqual({ r: 0.5, g: 0.25, b: 1, a: 0.5 });
    expect(lerCor("#fff")).toEqual({ r: 1, g: 1, b: 1, a: 1 });
    expect(lerCor("none").a).toBe(0);
  });
  it("compõe matrizes (aplica a da direita primeiro)", () => {
    const escala = [2, 0, 0, 2, 0, 0] as const;
    const mover = [1, 0, 0, 1, 10, 5] as const;
    expect(compor([...escala], [...mover])).toEqual([2, 0, 0, 2, 20, 10]);
  });
  it("faz os caminhos SVG das formas", () => {
    expect(caminhoRetangulo(0, 0, 10, 5)).toBe("M0 0H10V5H0Z");
    expect(caminhoRetangulo(0, 0, 10, 10, 2)).toContain("A2 2");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "line");
    svg.setAttribute("x1", "1"); svg.setAttribute("y1", "2"); svg.setAttribute("x2", "3"); svg.setAttribute("y2", "4");
    expect(caminhoDeElemento(svg)).toBe("M1 2L3 4");
  });
  it("o canto arredondado nunca passa da metade do lado (bolinhas e pílulas)", () => {
    expect(lerRaio("50%", 6, 6)).toBe(3);
    expect(lerRaio("999px", 80, 20)).toBe(10);
    expect(lerRaio("8px", 80, 40)).toBe(8);
    expect(lerRaio("", 80, 40)).toBe(0);
  });
  it("lê os degradês das capas", () => {
    expect(separarCamadas("linear-gradient(135deg, rgb(1, 2, 3), rgb(4, 5, 6)), url(a.png)")).toHaveLength(2);
    expect(anguloDoDegrade("135deg")).toBe(135);
    expect(anguloDoDegrade("to right")).toBe(90);
    expect(anguloDoDegrade("rgb(1, 2, 3)")).toBeNull();
  });
});

describe("folha simples (consulta e cartão do pet)", () => {
  const md = "# Para a consulta\n\n## Remédios\n- **Sertralina** — 50 mg\nNada mais.";
  it("separa títulos, linhas e negrito", () => {
    expect(pedacos(md).map((p) => p.tag)).toEqual(["h1", "h2", "li", "p"]);
    expect(pedacos(md)[2].partes).toEqual([{ texto: "Sertralina", forte: true }, { texto: " — 50 mg", forte: false }]);
  });
  it("para copiar, tira as marcas", () => expect(semMarcas(md)).toBe("Para a consulta\n\nRemédios\n- Sertralina — 50 mg\nNada mais."));
});

describe("exportar: fontes do PDF", () => {
  it("as fontes das normas entram pelas substitutas de mesma medida", () => {
    expect(familiasDaPilha('"Times New Roman", Times, Tinos, serif')).toEqual(["Times New Roman", "Times", "Tinos", "serif"]);
    expect(escolherFamilia('"Times New Roman", Times, serif').familia).toBe("Tinos");
    expect(escolherFamilia("Arial, sans-serif").familia).toBe("Arimo");
    expect(escolherFamilia("Calibri, Carlito, sans-serif").familia).toBe("Carlito");
    expect(escolherFamilia("monospace").familia).toBe("Cousine");
  });
});

/** Os textos de dentro de um .docx (que é um zip), sem biblioteca. */
async function lerZip(b: Buffer): Promise<Record<string, string>> {
  const { inflateRawSync } = await import("node:zlib");
  const saida: Record<string, string> = {};
  const fim = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  let p = b.readUInt32LE(fim + 16);
  for (let i = b.readUInt16LE(fim + 10); i > 0; i--) {
    const metodo = b.readUInt16LE(p + 10), tam = b.readUInt32LE(p + 20), nome = b.readUInt16LE(p + 28), local = b.readUInt32LE(p + 42);
    const dados = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    const bruto = b.subarray(dados, dados + tam);
    saida[b.toString("utf8", p + 46, p + 46 + nome)] = (metodo ? inflateRawSync(bruto) : bruto).toString("utf8");
    p += 46 + nome + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return saida;
}

describe("exportar: arquivos", () => {
  it("nome de arquivo seguro", () => {
    expect(nomeDeArquivo("TCC: versão 2/3", "pdf")).toBe("TCC versão 2 3.pdf");
    expect(nomeDeArquivo("   ", "docx")).toBe("Documento.docx");
  });
  it("texto simples e Markdown", async () => {
    expect(textoSimples("<h1>Título</h1><p>um <strong>dois</strong></p>")).toBe("Título\n\num dois\n");
    const md = await markdown("<h1>Título</h1><p>um <strong>dois</strong></p><ul><li><p>item</p></li></ul>");
    expect(md).toContain("# Título");
    expect(md).toContain("**dois**");
    expect(md).toContain("- item");
  });
  it("PDF com o tamanho da página, formas e traços", async () => {
    const r = await gerarPdf([{
      largura: 794, altura: 1123, itens: [
        { tipo: "retangulo", x: 0, y: 0, w: 794, h: 1123, cor: { r: 1, g: 1, b: 0.9, a: 1 } },
        { tipo: "linha", x1: 10, y1: 10, x2: 200, y2: 10, cor: { r: 0, g: 0, b: 0, a: 1 }, largura: 1 },
        { tipo: "caminho", d: "M0 0L10 10", matriz: [1, 0, 0, 1, 50, 50], contorno: { r: 0, g: 0, b: 1, a: 1 }, larguraContorno: 2 },
      ],
    }], { titulo: "Teste" });
    expect(new TextDecoder().decode(r.bytes.slice(0, 5))).toBe("%PDF-");
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(r.bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(596);
    expect(doc.getTitle()).toBe("Teste");
  });
  it("Word com estilos, títulos e listas", async () => {
    const json = { type: "doc", content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Introdução" }] },
      { type: "paragraph", attrs: { meuEstilo: "e-1" }, content: [{ type: "text", text: "Texto", marks: [{ type: "bold" }] }] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "item" }] }] }] },
    ] };
    const blob = await gerarDocx(json, { ...CONFIG_PADRAO, conjunto: "abnt", cabecalho: "Universidade" }, [{ id: "e-1", nome: "Destaque meu", base: "p", fonte: "Georgia", tamanho: 14, cor: "", negrito: false, italico: false, sublinhado: false, caixa: "", alinhamento: "", entrelinha: 0, recuoPrimeira: -1, recuoEsquerda: 0, espacoAntes: -1, espacoDepois: -1, capitular: 0 }], "TCC");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x50); // "PK": é um .docx (zip)
    expect(bytes.length).toBeGreaterThan(3000);
  });
  it("Word na ABNT: margens, numeração do próprio Word e capa numa parte só dela", async () => {
    const { configDaNorma, NORMAS_DO_APP } = await import("../caderno/normas/regras");
    const json = { type: "doc", content: [
      { type: "folhaInteira", attrs: { papel: "capa" }, content: [{ type: "paragraph", content: [{ type: "text", text: "ANA" }] }, { type: "paragraph", attrs: { empurra: true }, content: [{ type: "text", text: "2026" }] }] },
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Resumo" }] }, { type: "paragraph", content: [{ type: "text", text: "Um." }] },
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Introdução" }] }, { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Dito." }] }] },
    ] };
    const blob = await gerarDocx(json, configDaNorma("abnt", NORMAS_DO_APP.normas.abnt, CONFIG_PADRAO, "serifa"), [], "TCC");
    const zip = await lerZip(Buffer.from(await blob.arrayBuffer()));
    const xml = zip["word/document.xml"];
    expect(xml.match(/<w:sectPr/g)).toHaveLength(3);
    expect(xml).toMatch(/<w:pgMar[^>]*w:top="1701"/);
    expect(xml).toContain('w:left="2268"'); // 4 cm da citação longa
    expect(xml.match(/<w:numPr>/g)).toHaveLength(1); // só a Introdução leva número
    // O número da página só aparece da introdução em diante.
    expect(Object.keys(zip).filter((n) => /header\d*\.xml$/.test(n) && zip[n].includes("PAGE"))).toHaveLength(1);
  });
});
