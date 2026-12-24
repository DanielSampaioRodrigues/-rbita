// @vitest-environment jsdom
import { Editor, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { lerConfigDocumento, varsDoDocumento } from "../editor/estilos";
import { extensoesBase } from "../editor/extensoes";
import { citacoesDoTexto, conferir } from "./conferir";
import { formatarNaNorma, naturezaPadrao, textoDe } from "./formatar";
import base from "./regras.json";
import { configDaNorma, lerNormas, lerRegras, NORMAS_DO_APP, oQueMudou, regrasEmFrases } from "./regras";
import { lerTrabalho, TRABALHO_VAZIO } from "./trabalho";

const { abnt, apa } = NORMAS_DO_APP.normas;
const json = (html: string): JSONContent => { const e = new Editor({ extensions: extensoesBase(), content: html }); const j = e.getJSON(); e.destroy(); return j; };
const html = (doc: JSONContent) => { const e = new Editor({ extensions: extensoesBase(), content: doc }); const h = e.getHTML(); e.destroy(); return h; };
const sem = { capa: false, sumario: false, trabalho: TRABALHO_VAZIO };

describe("regras das normas", () => {
  it("as do app são válidas e têm as medidas da ABNT", () => {
    expect(abnt.margens).toEqual({ topo: 3, baixo: 2, esquerda: 3, direita: 2 });
    expect(abnt.citacaoLonga.recuo).toBe(4);
    expect(apa.texto.entrelinha).toBe(2);
  });
  it("recusa arquivo com valor sem sentido, etiqueta ou campo faltando", () => {
    const muda = (f: (x: Record<string, unknown>) => void) => { const c = JSON.parse(JSON.stringify(base)); f(c.normas.abnt); return lerNormas(c); };
    expect(muda(() => {})).not.toBeNull();
    expect(muda((a) => { (a as { margens: { topo: number } }).margens.topo = 40; })).toBeNull();
    expect(muda((a) => { a.nome = "<img src=x>"; })).toBeNull();
    expect(muda((a) => { delete a.texto; })).toBeNull();
    expect(lerRegras("oi")).toBeNull();
  });
  it("mostra só o que mudou, em palavras", () => {
    const nova = { ...abnt, citacaoLonga: { ...abnt.citacaoLonga, recuo: 3 } };
    expect(oQueMudou(abnt, nova)).toEqual([{ nome: "Citação longa", antes: "mais de 3 linhas: recuo de 4 cm, tamanho 10, entrelinha 1", depois: "mais de 3 linhas: recuo de 3 cm, tamanho 10, entrelinha 1" }]);
    expect(regrasEmFrases(apa).length).toBeGreaterThan(10);
  });
  it("o documento guarda as regras com que foi formatado", () => {
    const c = configDaNorma("abnt", abnt, lerConfigDocumento(null), "semSerifa");
    const lido = lerConfigDocumento(JSON.parse(JSON.stringify(c)));
    expect(lido).toEqual(c);
    expect(varsDoDocumento(lido)["--doc-fonte"]).toContain("Arial");
    // Documento antigo em ABNT, sem a cópia das regras: continua com a cara que tinha.
    expect(varsDoDocumento(lerConfigDocumento({ conjunto: "abnt" }))["--doc-h1-tam"]).toBeUndefined();
  });
});

describe("formatar", () => {
  it("limpa a formatação solta, as linhas em branco e o número digitado", () => {
    const r = formatarNaNorma(json('<p style="text-align: center"><strong>1. INTRODUÇÃO</strong></p><p></p><p></p><p><span style="font-family: Calibri; font-size: 11pt; color: #333333">Um texto <strong>forte</strong>.</span></p><p><strong>1.1 Objetivo geral</strong></p><p>3 maçãs caíram.</p>'), "abnt", abnt, sem);
    expect(html(r.doc)).toBe("<h1>INTRODUÇÃO</h1><p>Um texto <strong>forte</strong>.</p><h2>Objetivo geral</h2><p>3 maçãs caíram.</p>");
    expect(r.resumo).toMatchObject({ titulos: 2, numeros: 2, linhasEmBranco: 2 });
  });
  it("citação longa sai das aspas e fica recuada; a curta fica no texto", () => {
    const longa = "palavra ".repeat(45).trim();
    const r = formatarNaNorma(json(`<p>“${longa}” (Silva, 2020, p. 3).</p><p>“Uma citação curta” (Silva, 2020, p. 3).</p>`), "abnt", abnt, sem);
    expect(r.doc.content?.[0].type).toBe("blockquote");
    expect(textoDe(r.doc.content?.[0])).toBe(`${longa} (Silva, 2020, p. 3).`);
    expect(r.doc.content?.[1].type).toBe("paragraph");
  });
  it("põe as referências em ordem, mesmo vindas em lista", () => {
    const r = formatarNaNorma(json("<h1>Conclusão</h1><p>Fim.</p><h2>Referências bibliográficas</h2><ul><li><p>SOUZA, B. Livro. 2010.</p></li><li><p>ÁVILA, C. Outro. 2011.</p></li></ul>"), "abnt", abnt, sem);
    expect(html(r.doc)).toContain('<h1>Referências</h1><p data-estilo="referencia">ÁVILA, C. Outro. 2011.</p><p data-estilo="referencia">SOUZA, B. Livro. 2010.</p>');
    expect(r.resumo.referencias).toBe(2);
  });
  it("capa, folha de rosto e sumário entram antes do texto, e formatar de novo não repete", () => {
    const trabalho = lerTrabalho({ ...TRABALHO_VAZIO, instituicao: "Universidade Exemplo", autores: "Ana Lima; Rui Sá", titulo: "Memória", subtitulo: "um estudo", cidade: "Recife", ano: "2026", curso: "Psicologia" });
    const op = { capa: true, sumario: true, trabalho };
    const um = formatarNaNorma(json('<h1 data-estilo="titulo">Memória</h1><h1>Resumo</h1><p>Texto do resumo.</p><h1>Introdução</h1><p>Oi.</p>'), "abnt", abnt, op).doc;
    expect(um.content?.map((n) => n.type)).toEqual(["folhaInteira", "folhaInteira", "heading", "paragraph", "sumario", "heading", "paragraph"]);
    expect(textoDe(um.content?.[0])).toContain("MEMÓRIA: um estudo");
    const dois = formatarNaNorma(json(html(um)), "abnt", abnt, op).doc;
    expect(html(dois)).toBe(html(um));
    expect(naturezaPadrao(trabalho)).toBe("Trabalho apresentado ao curso de Psicologia da Universidade Exemplo, como requisito parcial para aprovação.");
  });
  it("APA: uma página de título só, e o título repetido no começo do texto", () => {
    const r = formatarNaNorma(json("<p>Texto.</p><p>Referências</p><p>Silva, A. (2020). Livro.</p>"), "apa", apa, { capa: true, sumario: false, trabalho: { ...TRABALHO_VAZIO, titulo: "Memória" } });
    expect(r.doc.content?.[0].attrs?.papel).toBe("rosto-apa");
    expect(html(r.doc)).toContain('<h1 data-estilo="titulo">Memória</h1><p>Texto.</p><h1 data-quebra-antes=""');
  });
});

describe("conferir", () => {
  it("APA com resumo: o título vem depois dele, e avisa das referências no jeito da ABNT", () => {
    const { doc } = formatarNaNorma(json("<h1>Resumo</h1><p>Um.</p><h1>Método</h1><p>Dois.</p><h1>Referências</h1><p>SILVA, Ana. Livro. 2020.</p>"), "apa", apa, { capa: true, sumario: false, trabalho: { ...TRABALHO_VAZIO, titulo: "Memória" } });
    expect(doc.content?.map((n) => textoDe(n)).slice(1)).toEqual(["Resumo", "Um.", "Memória", "Método", "Dois.", "Referências", "SILVA, Ana. Livro. 2020."]);
    expect(conferir(doc, "apa", apa, null)).toContainEqual({ tipo: "refOutraNorma", usa: "abnt" });
    expect(conferir(doc, "abnt", abnt, null).some((x) => x.tipo === "refOutraNorma")).toBe(false);
  });
  it("acha as citações dos dois jeitos", () => {
    const c = citacoesDoTexto("Como diz Freire (1987, p. 10), e outros (Silva; Souza, 2020; IBGE, 2011) concordam. Em casa (dia 3) não.");
    expect(c.some((x) => x.nomes[0] === "Freire" && x.ano === "1987" && !x.entre)).toBe(true);
    expect(c.some((x) => x.entre && x.nomes[0] === "Silva")).toBe(true);
    expect(c).toHaveLength(2);
  });
  it("diz o que falta, sem mexer no texto", () => {
    const doc = json("<h1>Introdução</h1><p>Segundo Freire (1987), tudo muda. “Uma frase citada bem comprida aqui” (SILVA, 2020).</p><h1>Referências</h1><p>SILVA, Ana. Livro. São Paulo: Exemplo, 2020.</p><p>COSTA, Rui. Outro. Recife: Exemplo, 1999.</p>");
    const a = conferir(doc, "abnt", abnt, null);
    expect(a.find((x) => x.tipo === "citada")).toEqual({ tipo: "citada", nomes: ["Freire, 1987"] });
    expect(a.find((x) => x.tipo === "naoCitada")).toEqual({ tipo: "naoCitada", nomes: ["COSTA, Rui"] });
    expect(a.find((x) => x.tipo === "semPagina")).toBeTruthy();
    expect(a.find((x) => x.tipo === "maiusculas")).toEqual({ tipo: "maiusculas", trechos: ["(SILVA, 2020)"] });
    expect(a.some((x) => x.tipo === "secao" && x.nome === "conclusao")).toBe(true);
  });
});
