// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { extensoesBase } from "./extensoes";
import { aceitarMexida, blocosDoTexto, desfazerMexida, mexerNoTexto, MexidaDaIa, repartir, temMexida, trocas } from "./mexer";

const abrir = (html: string) => new Editor({ extensions: [...extensoesBase(), MexidaDaIa], content: html });
const mexer = (e: Editor, novos: { n: number; html: string }[]) => mexerNoTexto(e, blocosDoTexto(e.state.doc), novos);

describe("blocos que vão para a IA", () => {
  it("numera parágrafos, listas e títulos, e guarda o que não é texto", () => {
    const e = abrir('<h2>Título</h2><p>um <strong>dois</strong></p><img src="data:image/png;base64,AA=="><ul><li><p>a</p></li><li><p>b</p></li></ul><p></p>');
    expect(blocosDoTexto(e.state.doc).map((b) => b.html)).toEqual(["<h2>Título</h2>", "<p>um <strong>dois</strong></p>", "<ul><li><p>a</p></li><li><p>b</p></li></ul>"]);
    e.destroy();
  });
  it("com um trecho escolhido, vai só o que ele toca", () => {
    const e = abrir("<p>primeiro</p><p>segundo</p><p>terceiro</p>");
    expect(blocosDoTexto(e.state.doc, 12, 14).map((b) => b.html)).toEqual(["<p>segundo</p>"]);
    e.destroy();
  });
});

describe("palavra por palavra", () => {
  it("acha só o que mudou", () => {
    expect(trocas(["a", " ", "casa", " ", "sao"], ["a", " ", "casa", " ", "são"])).toEqual([{ de: 4, ate: 5, novoDe: 4, novoAte: 5 }]);
    expect(trocas(["a"], ["a"])).toEqual([]);
    expect(trocas([], ["a"])).toEqual([{ de: 0, ate: 0, novoDe: 0, novoAte: 1 }]);
  });
});

describe("mudanças no texto", () => {
  it("troca a palavra e deixa a cor e o alinhamento", () => {
    const e = abrir('<p style="text-align: center">as <span style="color: #ff0000">criança</span> brinca</p>');
    expect(mexer(e, [{ n: 1, html: "<p>as crianças brincam</p>" }])).toEqual({ mudados: 1, recusados: 0 });
    const h = e.getHTML();
    expect(e.getText()).toBe("as crianças brincam");
    expect(h).toContain("text-align: center");
    expect(h).toMatch(/<span style="color: [^"]+">crianças<\/span>/);
    e.destroy();
  });
  it("junta o que é novo em volta sem refazer o parágrafo que já estava", () => {
    const e = abrir('<p>O sono ajuda a <span style="color: #ff0000">memória</span>.</p><p>fim</p>');
    mexer(e, [{ n: 1, html: "<h2>Sono</h2><p>O sono ajuda a memória.</p><p>Ele também descansa o corpo.</p>" }]);
    expect(e.getText({ blockSeparator: "|" })).toBe("Sono|O sono ajuda a memória.|Ele também descansa o corpo.|fim");
    expect(e.getHTML()).toMatch(/<span style="color: [^"]+">memória<\/span>/);
    e.destroy();
  });
  it("põe negrito onde a IA pediu e troca parágrafo por lista", () => {
    const e = abrir("<p>sono e memória</p><p>um, dois</p>");
    mexer(e, [{ n: 1, html: "<p>sono e <strong>memória</strong></p>" }, { n: 2, html: "<ul><li>um</li><li>dois</li></ul>" }]);
    expect(e.getHTML()).toContain("sono e <strong>memória</strong>");
    expect(e.state.doc.child(1).type.name).toBe("bulletList");
    e.destroy();
  });
  it("imagem dentro da lista volta no lugar; se a IA perde a marca, o bloco fica como estava", () => {
    const html = '<ul><li><p>sao</p><img src="data:image/png;base64,AA=="></li></ul>';
    const e = abrir(html), antes = e.getHTML();
    expect(blocosDoTexto(e.state.doc)[0].html).toContain("⟦1⟧");
    expect(mexer(e, [{ n: 1, html: "<ul><li><p>são</p></li></ul>" }])).toEqual({ mudados: 0, recusados: 1 });
    expect(e.getHTML()).toBe(antes);
    mexer(e, [{ n: 1, html: "<ul><li><p>são</p><p>⟦1⟧</p></li></ul>" }]);
    expect(e.getHTML()).toContain("são");
    expect(e.getHTML()).toContain("<img");
    e.destroy();
  });
  it("lista de tarefas continua de tarefas, com o que já estava marcado", () => {
    const e = abrir('<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>le o texto</p></li></ul>');
    mexer(e, [{ n: 1, html: "<ul><li>ler o texto</li></ul>" }]);
    const item = e.state.doc.child(0).child(0);
    expect([item.type.name, item.attrs.checked, item.textContent]).toEqual(["taskItem", true, "ler o texto"]);
    e.destroy();
  });
  it("apagar tudo deixa um parágrafo vazio, e número que não existe não muda nada", () => {
    const e = abrir("<p>a</p>");
    expect(mexer(e, [{ n: 9, html: "<p>x</p>" }])).toEqual({ mudados: 0, recusados: 1 });
    mexer(e, [{ n: 1, html: "" }]);
    expect(e.getHTML()).toMatch(/^<p[^>]*><\/p>$/);
    e.destroy();
  });
});

describe("documento grande e gente digitando", () => {
  it("reparte sem quebrar bloco no meio", () => {
    const b = (n: number) => ({ html: "x".repeat(n) });
    expect(repartir([b(5), b(5), b(5), b(30), b(1)], 10).map((p) => p.length)).toEqual([2, 1, 1, 1]);
    expect(repartir([], 10)).toEqual([]);
  });
  it("não passa por cima do que a pessoa mudou enquanto a IA lia", () => {
    const e = abrir("<p>um</p><p>dois</p>"), blocos = blocosDoTexto(e.state.doc);
    e.commands.insertContentAt(3, " mais");
    for (const b of blocos.slice(1)) b.pos += 5;
    expect(mexerNoTexto(e, blocos, [{ n: 1, html: "<p>UM</p>" }, { n: 2, html: "<p>DOIS</p>" }])).toEqual({ mudados: 1, recusados: 1 });
    expect(e.getText({ blockSeparator: "|" })).toBe("um mais|DOIS");
    e.destroy();
  });
});

describe("desfazer só o que a IA fez", () => {
  it("volta os blocos dela e deixa o que a pessoa escreveu depois", () => {
    const e = abrir("<p>um erro</p><p>meio</p><p>otro erro</p>"), t = () => e.getText({ blockSeparator: "|" });
    mexer(e, [{ n: 1, html: "<p>Um acerto novo</p>" }, { n: 3, html: "<p>outro acerto</p><p>a mais</p>" }]);
    expect(t()).toBe("Um acerto novo|meio|outro acerto|a mais");
    const meio = t().indexOf("meio") + 5;
    e.commands.insertContentAt(meio + 1, "!");
    expect(t()).toContain("meio!");
    expect(temMexida(e.state)).toBe(true);
    desfazerMexida(e);
    expect(t()).toBe("um erro|meio!|otro erro");
    expect(temMexida(e.state)).toBe(false);
    e.destroy();
  });
  it("Ctrl+Z desfaz tudo de uma vez, e aceitar só tira o sublinhado", () => {
    const e = abrir("<p>a1</p><p>b1</p>");
    mexer(e, [{ n: 1, html: "<p>a2</p>" }, { n: 2, html: "<p>b2</p>" }]);
    e.commands.undo();
    expect(e.getText({ blockSeparator: "|" })).toBe("a1|b1");
    expect(temMexida(e.state)).toBe(false);
    mexer(e, [{ n: 1, html: "<p>a2</p>" }]);
    aceitarMexida(e);
    expect(temMexida(e.state)).toBe(false);
    expect(e.getText({ blockSeparator: "|" })).toBe("a2|b1");
    e.destroy();
  });
  it("bloco apagado volta para o lugar dele", () => {
    const e = abrir("<p>um</p><p>dois</p><p>tres</p>");
    mexer(e, [{ n: 2, html: "" }]);
    expect(e.getText({ blockSeparator: "|" })).toBe("um|tres");
    desfazerMexida(e);
    expect(e.getText({ blockSeparator: "|" })).toBe("um|dois|tres");
    e.destroy();
  });
});
