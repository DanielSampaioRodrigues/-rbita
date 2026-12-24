// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { limparColado } from "./colar";
import { extensoesBase } from "./extensoes";
import { itensDoSumario } from "./sumario";
import { numerosDosTitulos, tituloSemNumero } from "./titulos";

const abrir = (content: string) => new Editor({ extensions: extensoesBase(), content });

describe("títulos e sumário", () => {
  it("numera as seções (1, 1.1, 1.1.1) e deixa sem número o que a norma pede", () => {
    const ed = abrir("<h1>Resumo</h1><h1>Introdução</h1><h2>Tema</h2><h3>Recorte</h3><h2>Problema</h2><h1>Método</h1><h3>Pulou um nível</h3><h1>Referências</h1><h1>Apêndice A — Roteiro</h1>");
    expect(numerosDosTitulos(ed.state.doc).map((n) => n.numero)).toEqual(["1", "1.1", "1.1.1", "1.2", "2", "2.1.1"]);
    expect(tituloSemNumero("REFERÊNCIAS")).toBe(true);
    expect(tituloSemNumero("Resumo dos capítulos")).toBe(false);
    ed.destroy();
  });
  it("o sumário leva os títulos até o nível 3", () => {
    const ed = abrir("<h1>Um</h1><h2>Dois</h2><h4>Quatro</h4>");
    expect(itensDoSumario(ed)).toEqual([{ nivel: 1, texto: "Um", pagina: 0 }, { nivel: 2, texto: "Dois", pagina: 0 }]);
    ed.destroy();
  });
});

describe("colar no texto", () => {
  const colado = (html: string) => { const ed = abrir(limparColado(html)); const h = ed.getHTML(); ed.destroy(); return h; };
  it("a lista do Word vira lista de verdade, com o nível", () => {
    const li = (n: number, marca: string, txt: string) => `<p class=MsoListParagraph style='margin-left:36.0pt;mso-list:l0 level${n} lfo1'><![if !supportLists]><span style='font-family:Symbol;mso-list:Ignore'>${marca}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span><![endif]>${txt}<o:p></o:p></p>`;
    const h = colado(`<html><body><!--StartFragment--><p class=MsoNormal style='font-family:Calibri;color:black'>Antes</p>${li(1, "·", "um")}${li(2, "o", "dentro")}${li(1, "·", "dois")}<p class=MsoNormal>Depois</p><!--EndFragment--></body></html>`);
    expect(h).toContain("<p>Antes</p><ul><li><p>um</p><ul><li><p>dentro</p></li></ul></li><li><p>dois</p></li></ul><p>Depois</p>");
  });
  it("do Google Docs fica o negrito e o itálico, sem a fonte, o preto e o falso negrito", () => {
    const h = colado(`<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr" style="line-height:1.38"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400">Texto </span><span style="font-family:Arial;font-weight:700">forte</span><span style="font-style:italic;color:#cc0000"> e vermelho</span></p></b>`);
    expect(h).toContain("Texto <strong>forte</strong>");
    expect(h).toContain("<em>");
    expect(h).toContain("rgb(204, 0, 0)");
    expect(h).not.toMatch(/font-family|font-size|background/);
  });
  it("tira programas e imagens que ficaram no outro computador", () => {
    const h = limparColado(`<p onclick="x()">oi<script>alert(1)</script><img src="file:///C:/foto.png"><img src="data:image/png;base64,AAAA"></p>`);
    expect(h).not.toMatch(/script|onclick|file:/);
    expect(h).toContain("data:image/png");
  });
});
