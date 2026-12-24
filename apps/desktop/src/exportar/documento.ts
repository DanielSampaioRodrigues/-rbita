// Exportar o documento de texto (o editor com páginas): PDF igual às páginas da tela,
// texto simples e Markdown. O Word fica em docx.ts.
import { Editor } from "@tiptap/core";
import { extensoesBase } from "../caderno/editor/extensoes";
import { cm, medidaDocumento, type ConfigDocumento } from "../caderno/editor/estilos";
import { paginarAgora } from "../caderno/editor/paginas";
import { medirPaginas, type PaginaMedida } from "./medir";

/** Mede as páginas do documento como saem no papel: sem o zoom, com as margens de
 *  verdade e os números dos títulos escritos. Tudo na mesma tarefa: nada pisca na tela. */
export async function medirDocumento(editor: Editor, config: ConfigDocumento): Promise<PaginaMedida[]> {
  await document.fonts.ready;
  const papel = (editor.view.dom as HTMLElement).closest<HTMLElement>(".doc-papel");
  if (!papel) return [];
  const folhas = papel.closest<HTMLElement>(".documento-folhas");
  const guardado = editor.storage.paginas;
  const antes = { zoom: folhas?.style.zoom ?? "", config: guardado.config, estilo: papel.getAttribute("style") ?? "" };
  const medida = medidaDocumento(config.tamanho);
  const mt = cm(config.margens.topo), mb = cm(config.margens.baixo);
  if (folhas) folhas.style.zoom = "1";
  papel.classList.add("exportando");
  papel.style.setProperty("--pg-vao", `${mt + mb}px`);
  papel.style.setProperty("--pg-cab", `${Math.round(mt - Math.max(27, mt - 38))}px`);
  papel.style.setProperty("--pg-rod", `${Math.round(mb - Math.max(27, mb - 38) - 16)}px`);
  guardado.exportando = true;
  guardado.config = { ...guardado.config, corrida: false };
  try {
    const { alturas } = paginarAgora(editor);
    editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false));
    const caixa = papel.getBoundingClientRect();
    let y = caixa.top;
    const regioes = alturas.map((a) => { const r = { x: caixa.left, y, largura: medida.largura, altura: medida.altura }; y += a + mt + mb; return r; });
    const paginas = medirPaginas(papel, regioes, 1, medida.largura, medida.altura);
    // Folha branca por baixo de cada página.
    for (const p of paginas) p.itens.unshift({ tipo: "retangulo", x: 0, y: 0, w: p.largura, h: p.altura, cor: { r: 1, g: 1, b: 1, a: 1 } });
    return paginas;
  } finally {
    guardado.exportando = false;
    guardado.config = antes.config;
    papel.classList.remove("exportando");
    papel.setAttribute("style", antes.estilo);
    if (folhas) folhas.style.zoom = antes.zoom;
    editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false));
    guardado.repaginar?.();
  }
}

/** Texto simples, com uma linha em branco entre os parágrafos. */
export function textoSimples(html: string): string {
  const ed = new Editor({ extensions: extensoesBase(), content: html || "" });
  try {
    return `${ed.getText({ blockSeparator: "\n\n" }).trim()}\n`;
  } finally {
    ed.destroy();
  }
}

/** Markdown (títulos, listas, negrito, itálico, links, citações). */
export async function markdown(html: string): Promise<string> {
  const { Markdown } = await import("@tiptap/markdown");
  const ed = new Editor({ extensions: [...extensoesBase(), Markdown], content: html || "" });
  try {
    const md = (ed as unknown as { getMarkdown: () => string }).getMarkdown();
    return `${md.trim()}\n`;
  } finally {
    ed.destroy();
  }
}
