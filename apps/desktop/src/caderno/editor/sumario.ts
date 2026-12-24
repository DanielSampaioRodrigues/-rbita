// Sumário automático (como no Word): um bloco no texto feito a partir dos títulos, com
// o número da página no documento paginado. É um bloco fechado (não se digita dentro);
// "Atualizar o sumário" refaz a lista. Vai para o PDF, o Word e o Markdown.
import { Node, type Editor } from "@tiptap/core";
import { numerosDasPaginas, paginaDe, paginarAgora } from "./paginas";
import { numerosDosTitulos, tituloAntesDoTexto } from "./titulos";

export interface ItemSumario { nivel: number; texto: string; pagina: number; numero?: string }

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    sumario: {
      /** Põe o sumário onde está o cursor (ou atualiza o que já existe). */
      porSumario: (itens: ItemSumario[]) => ReturnType;
    };
  }
}

const lerItens = (bruto: string | null): ItemSumario[] => {
  try {
    const v = JSON.parse(bruto ?? "[]");
    return Array.isArray(v) ? v.filter((i) => i && typeof i.texto === "string").map((i) => ({ nivel: Math.min(3, Math.max(1, Number(i.nivel) || 1)), texto: String(i.texto).slice(0, 300), pagina: Math.max(0, Number(i.pagina) || 0), ...(typeof i.numero === "string" && /^[\d.]{1,12}$/.test(i.numero) ? { numero: i.numero } : {}) })) : [];
  } catch { return []; }
};

export const TITULO_SUMARIO = "SUMÁRIO";

export const Sumario = Node.create({
  name: "sumario",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes() {
    return {
      itens: {
        default: [] as ItemSumario[],
        parseHTML: (el: HTMLElement) => lerItens(el.getAttribute("data-sumario")),
        renderHTML: (a: { itens?: ItemSumario[] }) => ({ "data-sumario": JSON.stringify(a.itens ?? []) }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "nav[data-sumario]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const itens = (node.attrs.itens as ItemSumario[]) ?? [];
    const numeros = Math.max(0, ...itens.map((i) => i.numero?.length ?? 0));
    return [
      "nav", { ...HTMLAttributes, class: "sumario", "aria-label": "Sumário", ...(numeros ? { style: `--sum-num: ${numeros}` } : {}) },
      ["p", { class: "sumario-titulo" }, TITULO_SUMARIO],
      ...itens.map((i) => [
        "p", { class: `sumario-item nivel-${i.nivel}` },
        ...(i.numero ? [["span", { class: "sumario-numero" }, `${i.numero} `]] : []),
        ["span", { class: "sumario-texto" }, i.texto],
        ["span", { class: "sumario-pontos", "aria-hidden": "true" }],
        ["span", { class: "sumario-pagina" }, i.pagina ? String(i.pagina) : ""],
      ]),
    ];
  },
  renderText({ node }) {
    const itens = (node.attrs.itens as ItemSumario[]) ?? [];
    return [TITULO_SUMARIO, ...itens.map((i) => `${"  ".repeat(i.nivel - 1)}${i.numero ? `${i.numero} ` : ""}${i.texto}${i.pagina ? ` ... ${i.pagina}` : ""}`)].join("\n");
  },
  // Markdown: uma lista com o número da página.
  renderMarkdown: (node: { attrs?: { itens?: ItemSumario[] } }) => {
    const itens = node.attrs?.itens ?? [];
    return `**${TITULO_SUMARIO}**\n\n${itens.map((i) => `${"  ".repeat(i.nivel - 1)}- ${i.numero ? `${i.numero} ` : ""}${i.texto}${i.pagina ? ` — ${i.pagina}` : ""}`).join("\n")}\n`;
  },
  addCommands() {
    return {
      porSumario: (itens) => ({ state, tr, dispatch }) => {
        let pos = -1;
        state.doc.descendants((n, p) => { if (pos < 0 && n.type.name === "sumario") pos = p; return pos < 0; });
        if (!dispatch) return true;
        if (pos >= 0) tr.setNodeMarkup(pos, undefined, { itens });
        else tr.replaceSelectionWith(this.type.create({ itens }));
        dispatch(tr);
        return true;
      },
    };
  },
} as Parameters<typeof Node.create>[0]);

/** Os títulos (até o nível 3) do documento, com o número e a página de cada um. */
export function itensDoSumario(editor: Editor): ItemSumario[] {
  const guardado = editor.storage.paginas as { config: { numerarTitulos: boolean; corrida: boolean } } | undefined;
  const numerar = !!guardado?.config.numerarTitulos;
  const numeros = numerar ? new Map(numerosDosTitulos(editor.state.doc).map((n) => [n.pos, n.numero])) : null;
  const paginas = guardado ? numerosDasPaginas(editor.state) : null;
  const itens: ItemSumario[] = [];
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === "sumario" || n.type.name === "folhaInteira") return false;
    if (n.type.name !== "heading") return true;
    const nivel = Number(n.attrs.level) || 1;
    const texto = n.textContent.trim();
    // Num trabalho numerado, o que vem antes do texto (Resumo, listas) não entra no sumário (NBR 6027).
    if (nivel > 3 || !texto || n.attrs.estilo === "titulo" || (numerar && tituloAntesDoTexto(texto))) return false;
    itens.push({ nivel, texto, pagina: paginas ? paginas[paginaDe(editor.state, pos) - 1]?.conta ?? 0 : 0, ...(numeros?.get(pos) ? { numero: numeros.get(pos) } : {}) });
    return false;
  });
  return itens;
}

/** Se o texto tem um sumário e ele ficou velho (mudou um título ou a página dele),
 *  refaz a lista. Não entra no Desfazer: o sumário é sempre um retrato dos títulos. */
export function manterSumario(editor: Editor) {
  if (editor.isDestroyed || editor.view.composing) return;
  const itens = itensDoSumario(editor);
  const { tr } = editor.state;
  let mudou = false;
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name !== "sumario") return n.type.name === "blockquote";
    if (itens.length && JSON.stringify(n.attrs.itens) !== JSON.stringify(itens)) { tr.setNodeMarkup(pos, undefined, { ...n.attrs, itens }); mudou = true; }
    return false;
  });
  if (mudou) editor.view.dispatch(tr.setMeta("addToHistory", false));
}

/** Põe ou atualiza o sumário. Duas passadas: pôr o sumário empurra os títulos de página. */
export async function porOuAtualizarSumario(editor: Editor): Promise<number> {
  const primeiros = itensDoSumario(editor);
  // Sem títulos ainda: não põe um sumário vazio.
  if (!primeiros.length) return 0;
  editor.chain().focus().porSumario(primeiros).run();
  if (editor.storage.paginas) paginarAgora(editor);
  const itens = itensDoSumario(editor);
  editor.commands.porSumario(itens);
  return itens.length;
}
