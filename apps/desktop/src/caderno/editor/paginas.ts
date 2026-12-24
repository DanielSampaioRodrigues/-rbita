// Páginas do documento de texto. O texto continua um só, e as páginas são só espaço
// posto entre as linhas (decorações do editor): nada entra no meio do que se digita.
// A conta de onde cortar está em `dividir.ts`; aqui se mede o que está na tela.
//
// Por que é feito em casa: a peça pronta que usávamos (tiptap-pagination-plus) virava
// cada linha vazia uma "tabela", e no Safari (iPad) isso criava parágrafos em branco a
// cada letra. Aqui a medição espera a pessoa parar de digitar e nunca roda no meio de
// um acento ou de uma palavra sugerida pelo teclado.
import { Extension, Node, type Editor } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import type { Node as No } from "@tiptap/pm/model";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { dividir, type BlocoMedido, type LinhaMedida, type Quebra } from "./dividir";
import { numerosDosTitulos, tituloAntesDoTexto } from "./titulos";

export interface ConfigPaginas {
  /** Largura do papel, em px (96 por polegada). */
  largura: number;
  /** Altura que o texto ocupa em cada página, em px. */
  util: number;
  /** Sem páginas (tela estreita): o texto só corre. */
  corrida: boolean;
  /** Título de nível 1 começa em página nova. */
  tituloNovaPagina: boolean;
  /** Títulos numerados (1, 1.1, 1.1.1). */
  numerarTitulos: boolean;
  /** O número da página só aparece a partir da introdução. */
  numeroDesdeOTexto: boolean;
}
export interface EstadoPaginas {
  quebras: Quebra[];
  /** Altura do texto de cada página, em px. O espaço entre elas é do CSS (`--pg-vao`). */
  alturas: number[];
}
interface EstadoPlugin extends EstadoPaginas { decos: DecorationSet }

export const chavePaginas = new PluginKey<EstadoPlugin>("paginas");
const VAZIO: EstadoPaginas = { quebras: [], alturas: [0] };

export const estadoDasPaginas = (s: EditorState): EstadoPaginas => chavePaginas.getState(s) ?? VAZIO;
/** Em que página (a partir de 1) está uma posição do texto. */
export const paginaDe = (s: EditorState, pos: number) => 1 + estadoDasPaginas(s).quebras.filter((q) => q.pos <= pos).length;

interface Guardado {
  config: ConfigPaginas;
  /** Pede uma divisão nova (mudou a margem, a letra...). */
  repaginar: (() => void) | null;
  /** O PDF lê letras de verdade: na hora de exportar, os números dos títulos entram no texto. */
  exportando: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    paginas: {
      /** O que vem depois do cursor passa para uma página nova (Ctrl + Enter). */
      quebraDePagina: () => ReturnType;
    };
  }
  interface Storage { paginas: Guardado }
}

/** A folha inteira (capa, folha de rosto): ocupa uma página, com o texto distribuído. */
export const FolhaInteira = Node.create({
  name: "folhaInteira",
  group: "block",
  content: "block+",
  defining: true,
  isolating: true,
  addAttributes() {
    return { papel: { default: "capa", parseHTML: (el: HTMLElement) => el.getAttribute("data-folha") || "capa", renderHTML: (a: { papel?: string }) => ({ "data-folha": a.papel ?? "capa" }) } };
  },
  parseHTML() { return [{ tag: "section[data-folha]" }]; },
  renderHTML({ HTMLAttributes }) { return ["section", HTMLAttributes, 0]; },
});

/** Parágrafo que começa página nova, e parágrafo que desce na folha inteira. */
export const AtributosPagina = Extension.create({
  name: "atributosPagina",
  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading"],
      attributes: {
        quebraAntes: {
          default: false, keepOnSplit: false,
          parseHTML: (el: HTMLElement) => el.hasAttribute("data-quebra-antes"),
          renderHTML: (a: { quebraAntes?: boolean }) => (a.quebraAntes ? { "data-quebra-antes": "", style: "break-before: page" } : {}),
        },
        empurra: {
          default: false, keepOnSplit: false,
          parseHTML: (el: HTMLElement) => el.hasAttribute("data-empurra"),
          renderHTML: (a: { empurra?: boolean }) => (a.empurra ? { "data-empurra": "" } : {}),
        },
      },
    }];
  },
});

// ---------- Numerar as páginas ----------

export interface NumeroDaPagina { conta: number; mostra: boolean; capa: boolean }
/** O número de cada página. A capa não é contada; num trabalho acadêmico, as páginas
 *  de antes do texto são contadas, mas o número só aparece a partir da introdução. */
export function numerosDasPaginas(s: EditorState, desdeOTexto = !!config(s)?.numeroDesdeOTexto): NumeroDaPagina[] {
  const { alturas } = estadoDasPaginas(s);
  const capas = new Set<number>();
  let texto = 0;
  let ultimaFolha = 0;
  s.doc.forEach((no, pos) => {
    if (no.type.name === "folhaInteira") {
      ultimaFolha = paginaDe(s, pos);
      if (no.attrs.papel === "capa") capas.add(ultimaFolha);
    } else if (!texto && no.type.name === "heading" && no.attrs.level === 1 && no.attrs.estilo !== "titulo" && no.textContent.trim() && !tituloAntesDoTexto(no.textContent)) texto = paginaDe(s, pos);
  });
  const inicio = desdeOTexto ? texto || ultimaFolha + 1 : 1;
  let conta = 0;
  return alturas.map((_a, i) => {
    const capa = capas.has(i + 1);
    if (!capa) conta++;
    return { conta: capa ? 0 : conta, mostra: !capa && i + 1 >= inicio, capa };
  });
}
/** A configuração fica guardada no próprio estado do editor (por documento). */
const configs = new WeakMap<object, () => ConfigPaginas>();
const config = (s: EditorState) => configs.get(s.schema)?.();

// ---------- Medir ----------

/** Quantos px da tela valem 1 px do papel (o zoom), seja como for que o navegador conta. */
const escalaDe = (dom: HTMLElement, largura: number) => (largura > 0 ? dom.getBoundingClientRect().width / largura : 1) || 1;

/** As linhas de um parágrafo e onde cada uma começa no texto. */
function linhasDoBloco(view: EditorView, el: HTMLElement, y0: number, k: number): LinhaMedida[] {
  const faixa = document.createRange();
  faixa.selectNodeContents(el);
  const lh = parseFloat(getComputedStyle(el).lineHeight);
  const cx = el.getBoundingClientRect();
  const linhas: { topo: number; base: number }[] = [];
  for (const r of Array.from(faixa.getClientRects()).filter((x) => x.height > 0).sort((a, b) => a.top - b.top)) {
    const ult = linhas[linhas.length - 1];
    if (ult && r.top < ult.base - Math.min(r.height, ult.base - ult.topo) * 0.5) ult.base = Math.max(ult.base, r.bottom);
    else linhas.push({ topo: r.top, base: r.bottom });
  }
  if (linhas.length < 2) return [];
  // A caixa da linha tem a entrelinha; a do texto, só a altura das letras.
  const passo = Number.isFinite(lh) ? lh * (cx.height / (el.offsetHeight || cx.height)) : 0;
  // Os textos do parágrafo, para achar a letra em que cada linha começa.
  const textos: Text[] = [];
  const anda = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest(".pg-vao, .num-titulo") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  while (anda.nextNode()) if ((anda.currentNode as Text).length) textos.push(anda.currentNode as Text);
  const meioDaLetra = (t: Text, i: number) => {
    faixa.setStart(t, i); faixa.setEnd(t, i + 1);
    const rs = faixa.getClientRects();
    const r = rs[rs.length - 1];
    return r ? (r.top + r.bottom) / 2 : -Infinity;
  };
  const saida: LinhaMedida[] = [];
  let ti = 0;
  linhas.forEach((l, i) => {
    const meio = (l.topo + l.base) / 2;
    const meia = Math.max(l.base - l.topo, passo) / 2;
    let pos = -1;
    if (i > 0) {
      const corte = (linhas[i - 1].base + l.topo) / 2;
      while (ti < textos.length && meioDaLetra(textos[ti], textos[ti].length - 1) < corte) ti++;
      const t = textos[ti];
      if (t) {
        let a = 0, b = t.length - 1;
        while (a < b) { const m = (a + b) >> 1; if (meioDaLetra(t, m) < corte) a = m + 1; else b = m; }
        pos = view.posAtDOM(t, a);
      }
    }
    saida.push({ topo: (meio - meia - y0) / k, base: (meio + meia - y0) / k, pos });
  });
  // Uma linha sem letra própria (só imagem): não corta ali.
  return saida.every((l, i) => i === 0 || l.pos > 0) ? saida : [];
}

function medirBlocos(view: EditorView, cfg: ConfigPaginas): BlocoMedido[] {
  const saida: BlocoMedido[] = [];
  const raiz = view.dom as HTMLElement;
  const k = escalaDe(raiz, cfg.largura);
  const y0 = raiz.getBoundingClientRect().top + parseFloat(getComputedStyle(raiz).paddingTop || "0") * k;
  const elDe = (pos: number) => { const d = view.nodeDOM(pos); return d instanceof HTMLElement ? d : null; };
  const juntar = (pos: number, elTopo: HTMLElement, elBase: HTMLElement, tipo: BlocoMedido["tipo"], extra: Partial<BlocoMedido> = {}) => {
    saida.push({ pos, topo: (elTopo.getBoundingClientRect().top - y0) / k, base: (elBase.getBoundingClientRect().bottom - y0) / k, tipo, ...extra });
  };
  const visitar = (no: No, pos: number, ini?: { pos: number; el: HTMLElement }, fim?: HTMLElement) => {
    const el = elDe(pos);
    if (!el) return;
    const nome = no.type.name;
    if (no.isTextblock) {
      const titulo = nome === "heading";
      const antes = !!no.attrs.quebraAntes || (titulo && cfg.tituloNovaPagina && no.attrs.level === 1 && no.attrs.estilo !== "titulo");
      juntar(ini?.pos ?? pos, ini?.el ?? el, fim ?? el, titulo ? "titulo" : "texto", { antes: antes || undefined, linhas: () => linhasDoBloco(view, el, y0, k) });
    } else if (nome === "bulletList" || nome === "orderedList" || nome === "taskList") {
      no.forEach((item, d) => {
        const pi = pos + 1 + d;
        const li = elDe(pi);
        if (!li) return;
        item.forEach((f, df, j) => visitar(f, pi + 1 + df, j === 0 ? { pos: pi, el: li } : undefined, j === item.childCount - 1 && f.isTextblock ? li : undefined));
      });
    } else if (nome === "blockquote") {
      no.forEach((f, d) => visitar(f, pos + 1 + d));
    } else if (nome === "table") {
      no.forEach((_tr, d, j) => {
        const tr = elDe(pos + 1 + d);
        if (tr) juntar(j === 0 ? pos : pos + 1 + d, j === 0 ? el : tr, tr, j === 0 ? "inteiro" : "fileira");
      });
    } else {
      juntar(pos, el, el, nome === "folhaInteira" ? "folha" : "inteiro", nome === "sumario" && cfg.tituloNovaPagina ? { antes: true } : {});
    }
  };
  view.state.doc.forEach((no, d) => visitar(no, d));
  return saida;
}

// ---------- Desenhar os vãos ----------

const alturaVao = (sobra: number) => `calc(${sobra.toFixed(2)}px + var(--pg-vao, 0px))`;

function decorar(doc: No, quebras: Quebra[]): DecorationSet {
  const decos: Decoration[] = [];
  quebras.forEach((q, i) => {
    const chave = `pg-${i}-${q.sobra.toFixed(2)}`;
    if (q.onde === "bloco") {
      const no = doc.nodeAt(q.pos);
      if (no) decos.push(Decoration.node(q.pos, q.pos + no.nodeSize, { class: "pg-inicio", style: `--pg-topo: ${alturaVao(q.sobra)}` }));
      return;
    }
    let colunas = 0;
    if (q.onde === "fileira") doc.nodeAt(q.pos)?.forEach((c) => { colunas += Number(c.attrs.colspan) || 1; });
    decos.push(Decoration.widget(q.pos, () => {
      if (q.onde === "fileira") {
        const tr = document.createElement("tr");
        tr.className = "pg-vao";
        const td = tr.appendChild(document.createElement("td"));
        td.colSpan = Math.max(1, colunas);
        td.style.height = alturaVao(q.sobra);
        return tr;
      }
      const s = document.createElement("span");
      s.className = "pg-vao";
      s.style.height = alturaVao(q.sobra);
      return s;
    }, { side: -1, key: chave, marks: [], ignoreSelection: true }));
  });
  return DecorationSet.create(doc, decos);
}

/** Mede e divide agora (sem esperar). Quem chama já decidiu que é boa hora. */
export function paginarAgora(editor: Editor): EstadoPaginas {
  const view = editor.view;
  const cfg = editor.storage.paginas.config;
  const antes = estadoDasPaginas(view.state);
  let novo: EstadoPaginas = VAZIO;
  if (!cfg.corrida) {
    const dom = view.dom as HTMLElement;
    const caixa = dom.parentElement as HTMLElement;
    // Mede como se fosse uma folha sem fim: os vãos somem só durante a conta. A altura
    // presa evita que a rolagem pule.
    const alturaAntes = caixa.style.minHeight;
    caixa.style.minHeight = `${caixa.offsetHeight}px`;
    caixa.classList.add("pg-medindo");
    try {
      novo = dividir(medirBlocos(view, cfg), cfg.util);
    } finally {
      caixa.classList.remove("pg-medindo");
      caixa.style.minHeight = alturaAntes;
    }
  }
  const igual = (a: EstadoPaginas, b: EstadoPaginas) =>
    a.quebras.length === b.quebras.length && a.quebras.every((q, i) => q.pos === b.quebras[i].pos && q.onde === b.quebras[i].onde && Math.abs(q.sobra - b.quebras[i].sobra) < 0.6)
    && a.alturas.length === b.alturas.length && a.alturas.every((h, i) => Math.abs(h - b.alturas[i]) < 0.6);
  // Trocar o tipo do parágrafo que abre a página (virar título) leva embora o vão preso a ele:
  // a divisão é a mesma, mas o espaço precisa voltar.
  const vaos = chavePaginas.getState(view.state)?.decos.find().length ?? 0;
  if (vaos !== novo.quebras.length || !igual(antes, novo)) view.dispatch(view.state.tr.setMeta(chavePaginas, novo).setMeta("addToHistory", false));
  return novo;
}

// ---------- Setas que atravessam a página ----------

/** Para cima e para baixo por cima do vão: o cursor vai para a linha da outra página. */
function atravessar(view: EditorView, paraBaixo: boolean, estender: boolean): boolean {
  const { quebras } = estadoDasPaginas(view.state);
  if (!quebras.length) return false;
  const head = view.state.selection.head;
  const q = paraBaixo ? quebras.find((x) => x.pos > head) : [...quebras].reverse().find((x) => x.pos <= head);
  if (!q) return false;
  const c = view.coordsAtPos(head);
  const alt = Math.max(8, c.bottom - c.top);
  // As beiradas do vão, pelo texto de um lado e do outro.
  const depois = view.coordsAtPos(Math.min(view.state.doc.content.size, q.pos + 1), 1);
  const antes = view.coordsAtPos(Math.max(1, q.pos - 1), -1);
  const longe = paraBaixo ? antes.top - c.top > alt * 0.8 : c.top - depois.top > alt * 0.8;
  // Na quebra de linha, a mesma posição existe dos dois lados: vale o lado em que o cursor está.
  const doOutroLado = paraBaixo ? c.top > antes.top + alt * 0.6 : c.top < depois.top - alt * 0.6;
  if (longe || doOutroLado) return false;
  const alvo = view.posAtCoords({ left: c.left, top: paraBaixo ? (depois.top + depois.bottom) / 2 : (antes.top + antes.bottom) / 2 });
  // Fora da parte visível não dá para perguntar pela tela: vai para a beirada do texto.
  const pos = alvo && (paraBaixo ? alvo.pos >= q.pos : alvo.pos < q.pos) ? alvo.pos : paraBaixo ? q.pos + 1 : Math.max(1, q.pos - 1);
  const $p = view.state.doc.resolve(Math.min(pos, view.state.doc.content.size));
  const sel = estender ? TextSelection.between(view.state.selection.$anchor, $p) : TextSelection.near($p, paraBaixo ? 1 : -1);
  view.dispatch(view.state.tr.setSelection(sel).scrollIntoView());
  return true;
}

export const Paginas = Extension.create<{ config: ConfigPaginas; aoDividir?: () => void }, Guardado>({
  name: "paginas",
  addOptions() {
    return { config: { largura: 794, util: 900, corrida: false, tituloNovaPagina: false, numerarTitulos: false, numeroDesdeOTexto: false } };
  },
  addStorage() { return { config: this.options.config, repaginar: null, exportando: false }; },
  addCommands() {
    return {
      quebraDePagina: () => ({ chain, state, commands }) => {
        const { $from, empty } = state.selection;
        // Dentro de tabela ou de folha inteira não há página nova.
        for (let d = $from.depth; d > 0; d--) if (["table", "folhaInteira"].includes($from.node(d).type.name)) return false;
        // No começo de um parágrafo, é ele que passa para a página nova.
        if (empty && $from.parentOffset === 0 && $from.pos > 2 && !$from.parent.attrs.quebraAntes && $from.depth === 1) return commands.updateAttributes($from.parent.type.name, { quebraAntes: true });
        return chain().splitBlock().updateAttributes("paragraph", { quebraAntes: true }).updateAttributes("heading", { quebraAntes: true }).scrollIntoView().run();
      },
    };
  },
  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => { this.editor.commands.quebraDePagina(); return true; },
      // No começo de um parágrafo que abre página: apagar tira primeiro a quebra.
      Backspace: () => {
        const { empty, $from } = this.editor.state.selection;
        if (!empty || $from.parentOffset > 0 || !$from.parent.attrs.quebraAntes) return false;
        return this.editor.commands.updateAttributes($from.parent.type.name, { quebraAntes: false });
      },
      ArrowDown: () => atravessar(this.editor.view, true, false),
      ArrowUp: () => atravessar(this.editor.view, false, false),
      "Shift-ArrowDown": () => atravessar(this.editor.view, true, true),
      "Shift-ArrowUp": () => atravessar(this.editor.view, false, true),
    };
  },
  addProseMirrorPlugins() {
    const { editor, storage, options } = this;
    configs.set(editor.schema, () => storage.config);
    let numerados: { doc: No; exportando: boolean; decos: DecorationSet } | null = null;
    return [
      new Plugin<EstadoPlugin>({
        key: chavePaginas,
        state: {
          init: () => ({ ...VAZIO, decos: DecorationSet.empty }),
          apply: (tr, v) => {
            const novo = tr.getMeta(chavePaginas) as EstadoPaginas | undefined;
            if (novo) return { ...novo, decos: decorar(tr.doc, novo.quebras) };
            if (!tr.docChanged) return v;
            return { ...v, quebras: v.quebras.map((q) => ({ ...q, pos: tr.mapping.map(q.pos) })), decos: v.decos.map(tr.mapping, tr.doc) };
          },
        },
        props: { decorations: (s) => chavePaginas.getState(s)?.decos },
        view: (view) => {
          let espera: ReturnType<typeof setTimeout> | undefined;
          let desde = 0;
          let digitou = 0;
          const rodar = () => {
            espera = undefined;
            if (view.isDestroyed) return;
            // No meio de um acento ou de uma sugestão do teclado: espera terminar.
            if (view.composing) { agendar(200); return; }
            desde = 0;
            paginarAgora(editor);
            options.aoDividir?.();
            // A linha em que se digita passou para a página seguinte: vai junto.
            if (digitou && performance.now() - digitou < 900 && view.hasFocus()) {
              const c = view.coordsAtPos(view.state.selection.head);
              if (c.bottom > window.innerHeight - 24 || c.top < 60) view.dispatch(view.state.tr.scrollIntoView().setMeta("addToHistory", false));
            }
            digitou = 0;
          };
          const agendar = (ms: number) => {
            const agora = performance.now();
            desde ||= agora;
            clearTimeout(espera);
            // Quem digita sem parar também vê a página mudar (no máximo meio segundo depois).
            espera = setTimeout(rodar, Math.max(0, Math.min(ms, 500 - (agora - desde))));
          };
          storage.repaginar = () => agendar(0);
          const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => agendar(80));
          ro?.observe(view.dom);
          void document.fonts?.ready.then(() => { if (!view.isDestroyed) agendar(0); });
          agendar(0);
          return {
            update: (_v, antes) => { if (!antes.doc.eq(view.state.doc)) { digitou = performance.now(); agendar(150); } },
            destroy: () => { clearTimeout(espera); ro?.disconnect(); storage.repaginar = null; },
          };
        },
      }),
      // O número de cada título (1, 1.1...) vem do CSS, sem entrar no texto nem atrapalhar
      // o cursor. Os títulos sem número (Resumo, Referências) ficam no centro.
      new Plugin({
        key: new PluginKey("numerosDosTitulos"),
        props: {
          decorations: (s) => {
            if (!storage.config.numerarTitulos) return null;
            if (numerados?.doc === s.doc && numerados.exportando === storage.exportando) return numerados.decos;
            const lista: Decoration[] = [];
            const numeros = new Map(numerosDosTitulos(s.doc).map((n) => [n.pos, n.numero]));
            s.doc.forEach((no, pos) => {
              if (no.type.name !== "heading" || no.attrs.estilo === "titulo") return;
              const n = numeros.get(pos);
              if (!n) { if (no.textContent.trim()) lista.push(Decoration.node(pos, pos + no.nodeSize, { class: "titulo-sem-numero" })); return; }
              // Largura do número: cada algarismo vale 1ch; o ponto e o espaço, metade.
              const larg = [...n].reduce((a, c) => a + (c === "." ? 0.5 : 1), 0.5);
              lista.push(Decoration.node(pos, pos + no.nodeSize, { class: storage.exportando ? "com-numero fixo" : "com-numero", "data-numero": n, style: `--num-larg: ${larg}ch` }));
              if (storage.exportando) lista.push(Decoration.widget(pos + 1, () => { const e = document.createElement("span"); e.className = "num-titulo"; e.textContent = `${n} `; return e; }, { side: -1, key: `n${n}`, marks: [] }));
            });
            const decos = DecorationSet.create(s.doc, lista);
            numerados = { doc: s.doc, exportando: storage.exportando, decos };
            return decos;
          },
        },
      }),
    ];
  },
});
