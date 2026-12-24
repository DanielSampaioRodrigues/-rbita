// Tudo o que dá para fazer com o texto, num lugar só: o que está ligado no cursor e as ações.
// A margem do documento, a tira da caixa de texto e a barrinha do trecho usam o mesmo.
import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { useRef, useState } from "react";
import { reduzirImagem } from "../../fundo";
import { useRecado } from "../../app/Recado";
import { textos } from "../../textos/pt-BR";
import { proximoTamanho, TAMANHOS_WORD } from "./atalhosWord";
import { lerEspaco } from "./espacoLetras";
import { lerPt, ocorrencias, type EstiloParagrafo } from "./estilos";
import { JanelaEstilo, JanelaMeusEstilos } from "./JanelaEstilos";
import { JanelaReferencia } from "./JanelaReferencia";
import { aplicarEstiloLetra, aplicarMeuEstilo, ESTILO_VAZIO, estiloDaSelecao, estiloDoParagrafo, salvarEstilo, useMeusEstilos, type EstiloProprio } from "./meusEstilos";
import { porOuAtualizarSumario } from "./sumario";

const t = textos.caderno.editor;
export const TAMANHOS = TAMANHOS_WORD;
/** O marca-texto da barrinha: a última cor usada nesta sessão. */
let ultimaMarca = "#fef08a";

export function useFormato(editor: Editor, { tamanhoCss = (n) => `${n}pt`, norma = "abnt" }: {
  /** Como escrever o tamanho da letra (a caixa do caderno acompanha o zoom da página). */
  tamanhoCss?: (pt: number) => string;
  norma?: "abnt" | "apa";
} = {}) {
  const recado = useRecado();
  const arquivo = useRef<HTMLInputElement>(null);
  const e = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const estilo: EstiloParagrafo = ed.isActive("heading", { level: 1 }) ? (ed.getAttributes("heading").estilo === "titulo" ? "titulo" : "h1")
        : ed.isActive("heading", { level: 2 }) ? "h2" : ed.isActive("heading", { level: 3 }) ? "h3" : ed.isActive("heading", { level: 4 }) ? "h4" : ed.isActive("blockquote") ? "citacao"
        : (["subtitulo", "legenda", "referencia", "destaque"].includes(ed.getAttributes("paragraph").estilo) ? ed.getAttributes("paragraph").estilo : "p");
      const ts = ed.getAttributes("textStyle");
      const bloco = ed.isActive("heading") ? ed.getAttributes("heading") : ed.getAttributes("paragraph");
      // Contagem pelo texto do documento (a mesma regra do Word: palavras separadas por espaço).
      const texto = ed.state.doc.textBetween(0, ed.state.doc.content.size, " ", " ");
      return {
        estilo, b: ed.isActive("bold"), i: ed.isActive("italic"), u: ed.isActive("underline"), s: ed.isActive("strike"),
        sobre: ed.isActive("superscript"), sub: ed.isActive("subscript"), versalete: ed.isActive("versalete"),
        lista: ed.isActive("bulletList"), numerada: ed.isActive("orderedList"), tarefas: ed.isActive("taskList"),
        alinhar: (["left", "center", "right", "justify"] as const).find((a) => ed.isActive({ textAlign: a })) ?? "left",
        fonte: (ts.fontFamily as string | undefined) ?? "", tamanho: (ts.fontSize as string | undefined) ?? "", cor: (ts.color as string | undefined) ?? "",
        espaco: lerEspaco(ts.letterSpacing),
        marca: (ed.getAttributes("highlight").color as string | undefined) ?? "", marcado: ed.isActive("highlight"),
        entrelinha: (bloco.entrelinha as string | null) ?? "", recuo: (bloco.recuo as number) ?? 0,
        meuEstilo: (bloco.meuEstilo as string | null) ?? "", capitular: (bloco.capitular as number | null) ?? 0,
        letra: (ed.getAttributes("estiloLetra").id as string | null) ?? "",
        tabela: ed.isActive("table"), linkAtivo: ed.isActive("link"), coberto: ed.isActive("coberto"), temCobertos: ed.getHTML().includes("data-coberto"), vazia: ed.state.selection.empty,
        desfazer: ed.can().undo(), refazer: ed.can().redo(),
        palavras: (texto.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length, caracteres: texto.replace(/\s+/g, " ").trim().length,
      };
    },
  });
  const c = () => editor.chain().focus();
  const paragrafo = (attrs: Record<string, unknown>) => c().updateAttributes("paragraph", attrs).updateAttributes("heading", attrs).run();
  const aplicarEstilo = (v: EstiloParagrafo) => {
    const ch = c();
    if (v === "p") ch.setParagraph().updateAttributes("paragraph", { estilo: null });
    else if (v === "titulo") ch.setHeading({ level: 1 }).updateAttributes("heading", { estilo: "titulo" });
    else if (v === "h1" || v === "h2" || v === "h3" || v === "h4") ch.setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 }).updateAttributes("heading", { estilo: null });
    else if (v === "citacao") ch.setParagraph().setBlockquote();
    else ch.setParagraph().updateAttributes("paragraph", { estilo: v });
    ch.run();
  };
  // Estilos da pessoa: aplicar, criar a partir do parágrafo, atualizar e ver a lista.
  const todos = useMeusEstilos();
  const meus = todos.filter((m) => !m.letra), letras = todos.filter((m) => m.letra);
  const meuAtual = meus.find((m) => m.id === e.meuEstilo);
  const [novoEstilo, setNovoEstilo] = useState<(Omit<EstiloProprio, "id"> & { id?: string }) | null>(null);
  const [verEstilos, setVerEstilos] = useState(false);
  const [referencia, setReferencia] = useState(false);
  const noAtual = () => {
    const { $from } = editor.state.selection;
    return estiloDoParagrafo($from.parent, (editor.getAttributes($from.parent.type.name).textAlign as string | null) ?? null);
  };
  const estilos = {
    pronto: (v: EstiloParagrafo) => { c().updateAttributes("paragraph", { meuEstilo: null }).updateAttributes("heading", { meuEstilo: null }).run(); aplicarEstilo(v); },
    meu: (m: EstiloProprio) => aplicarMeuEstilo(editor, m),
    criar: () => setNovoEstilo({ ...noAtual(), nome: t.meus.nomePadrao(meus.length + 1) }),
    criarLetra: () => setNovoEstilo({ ...estiloDaSelecao(editor), nome: t.meus.nomePadraoLetra(letras.length + 1) }),
    // O que foi mudado à mão neste parágrafo passa para o estilo (o resto do estilo fica).
    atualizar: () => {
      if (!meuAtual) return;
      const mudado = Object.fromEntries(Object.entries(noAtual()).filter(([k, val]) => k !== "base" && val !== ESTILO_VAZIO[k as keyof typeof ESTILO_VAZIO]));
      const novo = { ...meuAtual, ...mudado } as EstiloProprio;
      void salvarEstilo(novo).then(() => aplicarMeuEstilo(editor, novo));
    },
    gerenciar: () => setVerEstilos(true),
  };
  const tamanhoAtual = lerPt(e.tamanho);
  const porTamanho = (n: number) => (n ? c().setFontSize(tamanhoCss(n)).run() : c().unsetFontSize().run());
  const mudarTamanho = (passo: 1 | -1) => porTamanho(proximoTamanho(tamanhoAtual, passo));
  const inserirImagem = async (f: File) => {
    const u = URL.createObjectURL(f);
    try {
      const src = await reduzirImagem(u, 1400);
      c().setImage({ src, alt: f.name.replace(/\.[^.]+$/, "") }).run();
    } finally {
      URL.revokeObjectURL(u);
    }
  };
  const marcar = (cor: string) => { ultimaMarca = cor; c().setHighlight({ color: cor }).run(); };
  const porLink = (endereco: string) => {
    const end = endereco.trim();
    if (end) c().extendMarkRange("link").setLink({ href: /^[a-z]+:/i.test(end) ? end : `https://${end}` }).run(); else c().extendMarkRange("link").unsetLink().run();
  };
  const sumario = () => {
    const tinha = JSON.stringify(editor.getJSON()).includes('"type":"sumario"');
    void porOuAtualizarSumario(editor).then((n) => recado(n ? (tinha ? t.sumario.atualizado(n) : t.sumario.posto(n)) : t.sumario.semTitulos));
  };
  const janelas = (
    <>
      <input ref={arquivo} type="file" accept="image/*" hidden onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void inserirImagem(f); ev.target.value = ""; }} />
      <JanelaEstilo inicial={novoEstilo} aberta={!!novoEstilo} aoFechar={() => setNovoEstilo(null)} aoSalvar={(m) => (m.letra ? aplicarEstiloLetra(editor, m) : aplicarMeuEstilo(editor, m))} />
      <JanelaMeusEstilos aberta={verEstilos} aoFechar={() => setVerEstilos(false)} />
      <JanelaReferencia editor={editor} aberta={referencia} aoFechar={() => setReferencia(false)} normaInicial={norma} />
    </>
  );
  return {
    editor, e, c, paragrafo, estilos, meus, letras, meuAtual, tamanhoAtual, porTamanho, mudarTamanho, marcar, porLink, sumario, janelas,
    // Sem alinhamento posto à mão, os botões mostram o do estilo da pessoa.
    alinhar: e.alinhar === "left" && meuAtual?.alinhamento ? meuAtual.alinhamento : e.alinhar,
    /** Marca ou desmarca o trecho com a última cor usada. */
    // Depois de cobrir, o cursor sai do trecho: senão ele continuaria à vista.
    alternarCoberto: () => { const { to } = editor.state.selection, ja = e.coberto; const ch = c().alternarCoberto(); (ja ? ch : ch.setTextSelection(to)).run(); },
    alternarMarca: () => (e.marcado ? c().unsetHighlight().run() : marcar(ultimaMarca)),
    /** O endereço do link em que o cursor está ("" = nenhum). */
    linkAtual: () => (editor.getAttributes("link").href as string | undefined) ?? "",
    limpar: () => c().unsetAllMarks().updateAttributes("paragraph", { estilo: null, entrelinha: null }).run(),
    escolherImagem: () => arquivo.current?.click(),
    data: () => c().insertContent(new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })).run(),
    abrirReferencia: () => setReferencia(true),
  };
}
export type Formato = ReturnType<typeof useFormato>;

/** Localizar e substituir (sem ligar para acentos e maiúsculas). */
export function criarBusca(editor: Editor, busca: string, troca: string) {
  const posicoes = () => {
    const achadas: { de: number; ate: number }[] = [];
    if (!busca) return achadas;
    editor.state.doc.descendants((no, pos) => {
      if (!no.isText || !no.text) return;
      for (const i of ocorrencias(no.text, busca)) achadas.push({ de: pos + i, ate: pos + i + busca.length });
    });
    return achadas;
  };
  const proximo = (): string => {
    const ps = posicoes();
    if (ps.length) {
      const depois = editor.state.selection.to, alvo = ps.find((p) => p.de >= depois) ?? ps[0];
      editor.chain().focus().setTextSelection({ from: alvo.de, to: alvo.ate }).scrollIntoView().run();
    }
    return t.revisar.achados(ps.length);
  };
  return {
    proximo,
    substituir: (): string => {
      const { from, to } = editor.state.selection, sel = editor.state.doc.textBetween(from, to);
      if (busca && sel.length === busca.length && ocorrencias(sel, busca)[0] === 0) editor.chain().focus().insertContentAt({ from, to }, troca).run();
      return proximo();
    },
    substituirTudo: (): string => {
      const ps = posicoes().reverse(); // de trás para frente: as posições não andam
      if (!ps.length) return t.revisar.achados(0);
      let ch = editor.chain().focus();
      for (const p of ps) ch = troca ? ch.insertContentAt({ from: p.de, to: p.ate }, troca) : ch.deleteRange({ from: p.de, to: p.ate });
      ch.run();
      return t.revisar.trocados(ps.length);
    },
  };
}
