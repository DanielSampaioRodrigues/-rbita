// A IA mexendo no documento: o texto vai em blocos numerados e, na volta, só as palavras que
// mudaram são trocadas (cor, letra, recuo e o resto da formatação ficam). Tudo entra num passo só,
// o que mudou fica sublinhado, e "desfazer" volta só o que a IA fez, mesmo se a pessoa já digitou mais.
import { Extension, type Editor } from "@tiptap/core";
import { DOMParser as LeitorPM, Fragment, type Mark, type Node as No, type Schema } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import DOMPurify from "dompurify";

export interface BlocoMexido { n: number; html: string }
/** Um bloco do documento, do jeito que vai para a IA. `guardados` são as imagens e outras peças (⟦1⟧). */
export interface BlocoDoTexto { pos: number; no: No; html: string; guardados: Map<number, No> }

const SIMPLES: Record<string, string> = { bold: "strong", italic: "em", underline: "u", strike: "s", subscript: "sub", superscript: "sup" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const CAIXAS: Record<string, string> = { bulletList: "ul", taskList: "ul", orderedList: "ol", listItem: "li", taskItem: "li", blockquote: "blockquote", table: "table", tableRow: "tr", tableHeader: "th", tableCell: "td" };

/** Os blocos do texto (ou só os que o trecho escolhido toca), prontos para mandar. */
export function blocosDoTexto(doc: No, de = 0, ate = doc.content.size): BlocoDoTexto[] {
  const saida: BlocoDoTexto[] = [];
  let n = 0;
  const visitar = (no: No, pos: number) => {
    const guardados = new Map<number, No>();
    const guardar = (x: No) => { guardados.set(++n, x); return `⟦${n}⟧`; };
    const linha = (x: No): string => {
      let h = "";
      x.forEach((f) => {
        if (f.type.name === "hardBreak") { h += "<br>"; return; }
        const t = f.isText ? esc(f.text!) : guardar(f);
        const tags = f.marks.map((m) => SIMPLES[m.type.name]).filter(Boolean);
        h += tags.map((g) => `<${g}>`).join("") + t + [...tags].reverse().map((g) => `</${g}>`).join("");
      });
      return h;
    };
    const html = (x: No): string => {
      if (x.type.name === "heading") return `<h${x.attrs.level}>${linha(x)}</h${x.attrs.level}>`;
      if (x.isTextblock) return `<p>${linha(x)}</p>`;
      const g = CAIXAS[x.type.name];
      if (!g) return `<p>${guardar(x)}</p>`; // imagem ou outra peça dentro de uma lista ou tabela
      let h = "";
      x.forEach((f) => { h += html(f); });
      return `<${g}>${h}</${g}>`;
    };
    if (no.isTextblock || (CAIXAS[no.type.name] && no.childCount)) saida.push({ pos, no, html: html(no), guardados });
    // Peças que têm texto dentro (o recolhível): entra cada parte. Imagem e sumário não vão.
    else if (!no.isAtom) no.forEach((f, d) => { if (pos + 1 + d < ate && pos + 1 + d + f.nodeSize > de) visitar(f, pos + 1 + d); });
  };
  doc.forEach((no, pos) => { if (pos < ate && pos + no.nodeSize > de) visitar(no, pos); });
  // Linha vazia no fim do documento não precisa ir; no meio vai, para a ordem fazer sentido.
  while (saida.length > 1 && saida[saida.length - 1].html === "<p></p>") saida.pop();
  return saida;
}

// ---------- Palavra por palavra ----------

interface Peca { t: string; de: number; ate: number }
/** O texto de um bloco em palavras, espaços e sinais, com o lugar de cada um. */
function pecasDe(bloco: No, nome: (x: No) => string): Peca[] {
  const saida: Peca[] = [];
  let antes: string | null = null;
  bloco.forEach((f, pos) => {
    if (!f.isText) { saida.push({ t: f.type.name === "hardBreak" ? "\n" : nome(f), de: pos, ate: pos + f.nodeSize }); antes = null; return; }
    for (const m of f.text!.matchAll(/[\p{L}\p{N}]+|\s|[^\p{L}\p{N}\s]/gu)) {
      const u = saida[saida.length - 1], p = pos + m.index;
      // A palavra que muda de cor no meio continua uma palavra só.
      if (antes && u && u.ate === p && /^[\p{L}\p{N}]+$/u.test(u.t) && /^[\p{L}\p{N}]+$/u.test(m[0])) { u.t += m[0]; u.ate = p + m[0].length; }
      else saida.push({ t: m[0], de: p, ate: p + m[0].length });
      antes = m[0];
    }
  });
  return saida;
}

export interface Troca { de: number; ate: number; novoDe: number; novoAte: number }
/** O que muda de uma lista de palavras para a outra: [de, ate) da antiga vira [novoDe, novoAte) da nova. */
export function trocas(a: string[], b: string[]): Troca[] {
  let ini = 0, fa = a.length, fb = b.length;
  while (ini < fa && ini < fb && a[ini] === b[ini]) ini++;
  while (fa > ini && fb > ini && a[fa - 1] === b[fb - 1]) { fa--; fb--; }
  const n = fa - ini, m = fb - ini;
  if (!n && !m) return [];
  if (!n || !m || n * m > 6_000_000) return [{ de: ini, ate: fa, novoDe: ini, novoAte: fb }];
  const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  // Palavra vale mais que espaço: senão a conta prefere casar os espaços e pica a frase.
  const peso = (s: string) => (/^\s$/.test(s) ? 1 : 4);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[ini + i] === b[ini + j] ? L[i + 1][j + 1] + peso(a[ini + i]) : Math.max(L[i + 1][j], L[i][j + 1]);
  const s: Troca[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[ini + i] === b[ini + j]) { i++; j++; continue; }
    const t: Troca = { de: ini + i, ate: ini + i, novoDe: ini + j, novoAte: ini + j };
    while ((i < n || j < m) && !(i < n && j < m && a[ini + i] === b[ini + j])) {
      if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) t.ate = ini + ++i; else t.novoAte = ini + ++j;
    }
    s.push(t);
  }
  return s;
}

// ---------- Aplicar ----------

const LIMPO = { ALLOWED_TAGS: ["h1", "h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "em", "b", "i", "u", "s", "sub", "sup", "blockquote", "table", "thead", "tbody", "tr", "th", "td", "br"], ALLOWED_ATTR: [] };
const FAMILIA: Record<string, string> = { taskList: "bulletList", taskItem: "listItem", tableHeader: "tableCell", detailsSummary: "paragraph", heading: "paragraph" };
const forma = (no: No): string => { const f = FAMILIA[no.type.name] ?? no.type.name; if (no.isTextblock || no.isAtom) return no.isAtom ? "*" : "p"; const p: string[] = []; no.forEach((x) => void p.push(forma(x))); return `${f}(${p.join()})`; };
const textoDe = (no: No) => no.textBetween(0, no.content.size, " ", " ");
const palavras = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** Quanto das palavras de um está no outro (0 a 1). */
function parecido(a: string, b: string): number {
  const x = palavras(a), y = palavras(b);
  if (!x.length || !y.length) return 0;
  const tem = new Map<string, number>();
  for (const w of y) tem.set(w, (tem.get(w) ?? 0) + 1);
  let n = 0;
  for (const w of x) { const q = tem.get(w) ?? 0; if (q) { n++; tem.set(w, q - 1); } }
  return n / Math.min(x.length, y.length);
}

/** Troca, dentro de um bloco de texto, só o que ficou diferente. Devolve os pedaços novos. */
function trocarNoBloco(tr: Transaction, pos: number, novo: No, nome: (x: No) => string): { de: number; ate: number }[] {
  const antigo = tr.doc.nodeAt(pos)!, a = pecasDe(antigo, nome), b = pecasDe(novo, nome), base = pos + 1;
  const mudou: { de: number; ate: number }[] = [];
  const passos = trocas(a.map((x) => x.t), b.map((x) => x.t));
  for (const t of passos.reverse()) {
    const de = t.de < a.length ? a[t.de].de : antigo.content.size, ate = t.ate > t.de ? a[t.ate - 1].ate : de;
    // A palavra nova veste a formatação da que ela substitui (ou da vizinha de antes).
    const vizinho = ate > de ? antigo.nodeAt(de) : (de > 0 ? antigo.nodeAt(de - 1) : antigo.nodeAt(0));
    const marcas = (vizinho?.marks ?? []).filter((m) => m.type.name !== "duvida" && !(ate === de && m.type.name === "link"));
    const nos: No[] = [];
    if (t.novoAte > t.novoDe) novo.nodesBetween(b[t.novoDe].de, b[t.novoAte - 1].ate, (f, p) => {
      if (!f.isInline) return;
      if (!f.isText) { nos.push(f); return; }
      const i = Math.max(0, b[t.novoDe].de - p), j = Math.min(f.nodeSize, b[t.novoAte - 1].ate - p);
      if (j > i) nos.push(tr.doc.type.schema.text(f.text!.slice(i, j), marcas));
    });
    const conteudo = Fragment.from(nos);
    tr.replaceWith(base + de, base + ate, conteudo);
    for (const m of mudou) { m.de += conteudo.size - (ate - de); m.ate += conteudo.size - (ate - de); }
    if (conteudo.size) mudou.push({ de: base + de, ate: base + de + conteudo.size });
  }
  // Agora o texto é igual ao novo: acerta negrito, itálico e afins onde a IA mudou.
  const agora = tr.doc.nodeAt(pos)!, { schema } = tr.doc.type;
  const marcasEm = (x: No) => { const s: (readonly Mark[])[] = []; x.forEach((f) => { for (let i = 0; i < f.nodeSize; i++) s.push(f.marks); }); return s; };
  const ma = marcasEm(agora), mb = marcasEm(novo);
  if (ma.length !== mb.length) return mudou;
  for (const nomeMarca of Object.keys(SIMPLES)) {
    const tipo = schema.marks[nomeMarca];
    if (!tipo) continue;
    for (let i = 0; i < ma.length;) {
      const tem = !!tipo.isInSet(ma[i]), quer = !!tipo.isInSet(mb[i]);
      let j = i + 1;
      while (j < ma.length && !!tipo.isInSet(ma[j]) === tem && !!tipo.isInSet(mb[j]) === quer) j++;
      if (tem !== quer) { if (quer) tr.addMark(base + i, base + j, tipo.create()); else tr.removeMark(base + i, base + j, tipo); mudou.push({ de: base + i, ate: base + j }); }
      i = j;
    }
  }
  // Parágrafo que virou título (ou o contrário).
  if (agora.type !== novo.type && (novo.type.name === "heading" || agora.type.name === "heading")) { tr.setNodeMarkup(pos, novo.type, { ...agora.attrs, ...(novo.type.name === "heading" ? { level: novo.attrs.level } : {}) }, agora.marks); mudou.push({ de: base, ate: base + agora.content.size }); }
  else if (novo.type.name === "heading" && agora.attrs.level !== novo.attrs.level) { tr.setNodeAttribute(pos, "level", novo.attrs.level); mudou.push({ de: base, ate: base + agora.content.size }); }
  return mudou;
}

/** O HTML que voltou, como nós do editor, com as peças guardadas de volta no lugar. Nulo se faltou ou sobrou alguma. */
function lerNovo(schema: Schema, html: string, guardados: Map<number, No>): No[] | null {
  const corpo = new DOMParser().parseFromString(DOMPurify.sanitize(html, LIMPO), "text/html").body;
  const marcas = [...(corpo.textContent ?? "").matchAll(/⟦(\d+)⟧/g)].map((m) => Number(m[1]));
  if (marcas.length !== guardados.size || marcas.some((n) => !guardados.has(n)) || new Set(marcas).size !== marcas.length) return null;
  if (!corpo.textContent?.trim() && !corpo.children.length) return [];
  const doc = LeitorPM.fromSchema(schema).parse(corpo);
  const refazer = (no: No): No => {
    const filhos: No[] = [];
    no.forEach((f) => {
      const so = f.isTextblock ? /^\s*⟦(\d+)⟧\s*$/.exec(f.textContent) : null, peca = so && guardados.get(Number(so[1]));
      if (peca && !peca.isInline) { filhos.push(peca); return; }
      if (!f.isText) { filhos.push(refazer(f)); return; }
      for (const parte of f.text!.split(/(⟦\d+⟧)/)) {
        const m = /^⟦(\d+)⟧$/.exec(parte), g = m && guardados.get(Number(m[1]));
        if (g) filhos.push(g.isInline ? g : schema.text(" ")); else if (parte) filhos.push(schema.text(parte, f.marks));
      }
    });
    return no.copy(Fragment.from(filhos));
  };
  const saida: No[] = [];
  refazer(doc).forEach((f) => void saida.push(f));
  return saida;
}

interface Antes { de: number; ate: number; antes: Fragment }
interface Estado { mudou: { de: number; ate: number }[]; antes: Antes[]; doc: No | null }
const VAZIO: Estado = { mudou: [], antes: [], doc: null };
const chave = new PluginKey<Estado>("mexidaDaIa");

/** Põe as mudanças da IA no texto, num passo só. `somar` junta com o que ela já fez agora há pouco (documento em partes). */
export function mexerNoTexto(editor: Editor, blocos: BlocoDoTexto[], novos: BlocoMexido[], somar = false): { mudados: number; recusados: number } {
  const { state } = editor, { schema } = state, tr = state.tr;
  const mudou: { de: number; ate: number; passo: number }[] = [], antes: (Antes & { passo: number })[] = [];
  let mudados = 0, recusados = 0;
  for (const { n, html } of [...novos].sort((a, b) => b.n - a.n)) {
    const bloco = blocos[n - 1], velho = bloco && state.doc.nodeAt(bloco.pos);
    // Se a pessoa mexeu neste bloco enquanto a IA lia, vale o que a pessoa escreveu.
    if (!bloco || !velho || !velho.eq(bloco.no)) { recusados++; continue; }
    const lidos = lerNovo(schema, html, bloco.guardados);
    if (!lidos) { recusados++; continue; }
    const nome = (x: No) => { for (const [k, v] of bloco.guardados) if (v === x || v.eq(x)) return `⟦${k}⟧`; return "⟦?⟧"; };
    const passosAntes = tr.steps.length, pedacos: { de: number; ate: number }[] = [];
    let fim = bloco.pos + velho.nodeSize;
    try {
      // Qual dos novos é o que já estava aqui? Nele, só trocam as palavras; os outros entram em volta.
      const f = forma(velho);
      let igual = -1, melhor = 0;
      lidos.forEach((x, i) => { const p = lidos.length === 1 && velho.isTextblock ? 1 : textoDe(velho) === textoDe(x) ? 2 : parecido(textoDe(velho), textoDe(x)); if (forma(x) === f && p > melhor) { melhor = p; igual = i; } });
      if (igual >= 0 && melhor >= 0.4) {
        const depois = lidos.slice(igual + 1), primeiro = lidos.slice(0, igual);
        if (depois.length) { const c = Fragment.from(depois); tr.insert(fim, c); pedacos.push({ de: fim, ate: fim + c.size }); fim += c.size; }
        const internos: { velho: number; novo: No }[] = [];
        const juntar = (v: No, x: No, p: number) => { if (v.isTextblock) internos.push({ velho: p, novo: x }); else v.forEach((fv, desl, i) => juntar(fv, x.child(i), p + 1 + desl)); };
        juntar(velho, lidos[igual], bloco.pos);
        for (const { velho: p, novo } of internos.reverse()) {
          const tam = tr.doc.content.size, m = trocarNoBloco(tr, p, novo, nome), dif = tr.doc.content.size - tam;
          for (const x of pedacos) { x.de += dif; x.ate += dif; }
          fim += dif;
          pedacos.push(...m);
        }
        if (primeiro.length) { const c = Fragment.from(primeiro); tr.insert(bloco.pos, c); for (const x of pedacos) { x.de += c.size; x.ate += c.size; } pedacos.push({ de: bloco.pos, ate: bloco.pos + c.size }); fim += c.size; }
      } else {
        // Mudou de forma (parágrafo que virou lista, por exemplo): entra o novo, com o alinhamento de antes.
        const comAtributos = lidos.map((x) => (x.type === velho.type ? x.type.create({ ...velho.attrs, ...(x.type.name === "heading" ? { level: x.attrs.level } : {}) }, x.content, x.marks) : x));
        const pai = tr.doc.resolve(bloco.pos).parent;
        const c = Fragment.from(comAtributos.length || pai.childCount > 1 ? comAtributos : [schema.nodes.paragraph.create()]);
        tr.replaceWith(bloco.pos, fim, c);
        fim = bloco.pos + c.size;
        if (c.size) pedacos.push({ de: bloco.pos, ate: fim });
      }
    } catch {
      // Não coube no lugar (uma tabela torta, por exemplo): este bloco fica como estava.
      if (tr.steps.length > passosAntes) throw new Error("A mudança da IA não coube no texto. Nada mudou.");
      recusados++; continue;
    }
    if (tr.steps.length === passosAntes) continue; // devolveu igual
    mudados++;
    const passo = tr.steps.length;
    pedacos.forEach((x) => void mudou.push({ ...x, passo }));
    antes.push({ de: bloco.pos, ate: fim, antes: Fragment.from(velho), passo });
  }
  if (!tr.docChanged) return { mudados: 0, recusados };
  // Os de cima mexeram depois: o lugar dos de baixo andou junto.
  const levar = <T extends { de: number; ate: number; passo: number }>(x: T) => { const m = tr.mapping.slice(x.passo); return { ...x, de: m.map(x.de, 1), ate: Math.max(m.map(x.de, 1), m.map(x.ate, -1)) }; };
  const novo: Estado = { mudou: mudou.map(levar), antes: antes.map(levar), doc: state.doc };
  tr.setMeta(chave, { novo, somar }).setMeta("addToHistory", true);
  editor.view.dispatch(tr);
  return { mudados, recusados };
}

const mapear = (e: Estado, tr: Transaction): Estado => ({
  doc: e.doc,
  mudou: e.mudou.map((x) => ({ de: tr.mapping.map(x.de, 1), ate: tr.mapping.map(x.ate, -1) })).filter((x) => x.ate > x.de),
  antes: e.antes.map((x) => ({ ...x, de: tr.mapping.map(x.de, x.de === x.ate ? -1 : 1), ate: tr.mapping.map(x.ate, -1) })).map((x) => ({ ...x, ate: Math.max(x.de, x.ate) })),
});

/** Guarda o que a IA mudou até a pessoa dizer que ficou bom. */
export const MexidaDaIa = Extension.create({
  name: "mexidaDaIa",
  addProseMirrorPlugins() {
    return [new Plugin<Estado>({
      key: chave,
      state: {
        init: () => VAZIO,
        apply(tr, e) {
          const m = tr.getMeta(chave) as { novo: Estado; somar: boolean } | "limpar" | undefined;
          if (m === "limpar") return VAZIO;
          if (m) { if (!m.somar || !e.antes.length) return m.novo; const a = mapear(e, tr); return { doc: e.doc, mudou: [...a.mudou, ...m.novo.mudou], antes: [...a.antes, ...m.novo.antes] }; }
          if (!tr.docChanged || !e.antes.length) return e;
          // Ctrl+Z trouxe o texto de antes: não há mais o que mostrar.
          return e.doc?.eq(tr.doc) ? VAZIO : mapear(e, tr);
        },
      },
      props: { decorations: (s) => { const e = chave.getState(s); return e?.mudou.length ? DecorationSet.create(s.doc, e.mudou.map((x) => Decoration.inline(x.de, x.ate, { class: "ia-mudou" }))) : null; } },
    })];
  },
});

export const temMexida = (s: EditorState) => !!chave.getState(s)?.antes.length;
/** "Ficou bom": tira o sublinhado. */
export const aceitarMexida = (editor: Editor) => editor.view.dispatch(editor.state.tr.setMeta(chave, "limpar").setMeta("addToHistory", false));
/** Volta só os blocos em que a IA mexeu; o que a pessoa escreveu em outros lugares fica. */
export function desfazerMexida(editor: Editor): void {
  const e = chave.getState(editor.state);
  if (!e?.antes.length) return;
  const tr = editor.state.tr;
  for (const x of [...e.antes].sort((a, b) => b.de - a.de)) tr.replaceWith(x.de, x.ate, x.antes);
  editor.view.dispatch(tr.setMeta(chave, "limpar"));
}
/** Onde estão os parágrafos em que a IA mexeu, de cima para baixo. */
export const ondeMexeu = (editor: Editor): number[] => [...new Set((chave.getState(editor.state)?.antes ?? []).map((x) => x.de))].sort((a, b) => a - b);

/** Reparte os blocos em pedidos de um tamanho que a IA dá conta de responder. */
export function repartir<T extends { html: string }>(blocos: T[], maximo: number): T[][] {
  const partes: T[][] = [];
  let soma = Infinity;
  for (const b of blocos) {
    if (soma + b.html.length > maximo) { partes.push([]); soma = 0; }
    partes[partes.length - 1].push(b);
    soma += b.html.length;
  }
  return partes;
}
