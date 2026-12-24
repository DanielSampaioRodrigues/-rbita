// Documento de texto (modo "documento" da estante): um editor no estilo do Word e do
// Pages, com páginas de verdade (o texto passa sozinho para a página seguinte),
// estilos, cabeçalho, rodapé e número de página. O texto fica na cena da primeira
// página (`cena.documento`) e a configuração da página na folha dela
// (`papel.documento`), sem mudar o banco.
import { lerCena, serializarCena, type Cena } from "@orbita/caderno";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { api, type Caderno, type PaginaCaderno } from "../api";
import { Aviso } from "../componentes/Campo";
import { ABRIR_MENU, useEntrarImersivo } from "../app/Imersivo";
import { avisarMudanca } from "../dados";
import { reduzirImagem } from "../fundo";
import { AbasCadernos } from "./AbasCadernos";
import { useAula } from "./aula/Aula";
import { ouvirEscrita, useDoTocador } from "./aula/tocador";
import { useTextoComAula } from "./editor/hora";
import { useRecado } from "../app/Recado";
import { criarDaFoto, ehRecente, fotosDe, guardarFotos, marcarLida } from "./criarDaFoto";
import { textoDaFoto } from "./foto";
import { ConferirFoto, useFoto } from "./FotoLida";
import { Balao, BotaoCad, Fileira, LADOS_MARGEM, LinhaBalao, useBalao, useLadoMargem } from "./Margem";
import { textos } from "../textos/pt-BR";
import { useIaNoTexto } from "./editor/IaNoTexto";
import { MargemTexto } from "./editor/MargemTexto";
import { MexidaDaIa } from "./editor/mexer";
import type { QualTexto } from "./editor/BaloesTexto";
import { parteEm, partesDoTexto, rolarAte, useOndeNoTexto } from "./editor/partes";
import { manterSumario } from "./editor/sumario";
import { JanelaFormatar } from "./normas/JanelaFormatar";
import { cm, configPaginas, lerConfigDocumento, medidaDocumento, varsDoDocumento, type ConfigDocumento } from "./editor/estilos";
import { estadoDasPaginas, numerosDasPaginas, Paginas } from "./editor/paginas";
import { extensoesBase } from "./editor/extensoes";
import { mostrarAchado, useAchado } from "./achar";
import { lerOnde, useGuardarOnde, type OndeParou } from "./onde";
import { useCorDoPapel, useTemaCaderno } from "./temaCaderno";
import { markdown, medirDocumento, textoSimples } from "../exportar/documento";
import { useEnviar, type ArquivoPronto } from "../exportar/MenuEnviar";
import { useMeusEstilos } from "./editor/meusEstilos";
import { nomeDeArquivo } from "../exportar/entregar";
import { useGuardarAoSair } from "../pendencias";

const t = textos.caderno;
const te = t.editor;
const tm = t.margem;
const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** As medidas da página, em variáveis CSS. `inteiras`: cada folha com as margens de
 *  verdade; senão, as páginas ficam juntas, separadas só por um fio. */
export function varsDaPagina(c: ConfigDocumento, inteiras: boolean): Record<string, string> {
  const m = medidaDocumento(c.tamanho);
  const mt = cm(c.margens.topo), mb = cm(c.margens.baixo);
  const p = configPaginas(c);
  return {
    "--pg-larg": `${m.largura}px`, "--pg-util": `${p.util}px`, "--pg-mt": `${mt}px`, "--pg-mb": `${mb}px`, "--pg-ml": `${cm(c.margens.esquerda)}px`, "--pg-mr": `${cm(c.margens.direita)}px`,
    ...(inteiras ? varsFolhaInteira(mt, mb, 28) : { "--pg-vao": "64px", "--pg-cab": "25px", "--pg-rod": "8px" }),
  };
}
/** Onde ficam o cabeçalho e o rodapé na folha de verdade: a 2 cm da borda de cima com a
 *  margem de 3 cm (como pede a ABNT), e nunca a menos de 0,7 cm. */
const varsFolhaInteira = (mt: number, mb: number, fresta: number) => ({
  "--pg-vao": `${mt + mb + fresta}px`, "--pg-fresta": `${fresta}px`,
  "--pg-cab": `${Math.round(mt - Math.max(27, mt - 38))}px`, "--pg-rod": `${Math.round(mb - Math.max(27, mb - 38) - 16)}px`,
});

/** O que se vê em volta do texto e não faz parte dele: fio e número entre as páginas,
 *  cabeçalho, rodapé e, com as folhas inteiras, o papel de cada uma. */
function MarcasDasPaginas({ editor, config }: { editor: Editor; config: ConfigDocumento }) {
  const { alturas } = estadoDasPaginas(editor.state);
  const numeros = numerosDasPaginas(editor.state, config.numeroDesde === "texto");
  let soma = 0;
  return (
    <div className="doc-marcas" aria-hidden="true">
      {alturas.map((a, i) => {
        const y = soma;
        soma += a;
        const n = numeros[i];
        const numero = n?.mostra ? String(n.conta) : "";
        const centro = config.numero === "baixo-centro";
        return (
          <div key={i} className="doc-marca" style={{ top: `calc(var(--pg-mt) + ${y.toFixed(2)}px + ${i} * var(--pg-vao))`, height: a }}>
            <span className="doc-folha" data-exportar="nao" />
            {i > 0 && <span className="doc-corte" data-exportar="nao"><span>{te.paginaN(i + 1)}</span></span>}
            {!n?.capa && (
              <>
                <span className="doc-cab"><span>{config.cabecalho}</span><span>{config.numero === "cima-direita" ? numero : ""}</span></span>
                <span className={centro ? "doc-rod centro" : "doc-rod"}><span>{config.rodape}{centro && config.rodape && numero ? " · " : ""}{centro ? numero : ""}</span>{!centro && <span>{config.numero === "baixo-direita" ? numero : ""}</span>}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EditorPaginado({ html, config, inteiras, corrida, aoMudar, aoEditor }: {
  html: string; config: ConfigDocumento; inteiras: boolean;
  /** Tela estreita: o texto corre, sem páginas. */
  corrida: boolean;
  aoMudar: (html: string) => void; aoEditor: (e: Editor | null) => void;
}) {
  const aoMudarRef = useRef(aoMudar);
  aoMudarRef.current = aoMudar;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timerSumario = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const editorRef = useRef<Editor | null>(null);
  const [divisao, setDivisao] = useState(0);
  const paginas = configPaginas(config, corrida);
  const editor = useEditor({
    extensions: [...extensoesBase(), MexidaDaIa, Paginas.configure({ config: paginas, aoDividir: () => { setDivisao((n) => n + 1); clearTimeout(timerSumario.current); timerSumario.current = setTimeout(() => { if (editorRef.current) manterSumario(editorRef.current); }, 350); } })],
    content: html || "",
    editorProps: { attributes: { class: "doc-conteudo", "aria-label": te.documentoTitulo, spellcheck: "true", lang: "pt-BR" } },
    onUpdate: ({ editor: e }) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { timer.current = undefined; aoMudarRef.current(e.getHTML()); }, 500);
    },
  });
  editorRef.current = editor;
  useEffect(() => { aoEditor(editor); }, [editor, aoEditor]);
  // Mudou a margem, a norma ou a vista: divide de novo, sem refazer o editor (o cursor
  // e o Desfazer continuam).
  const chave = JSON.stringify([config, inteiras, corrida]);
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.storage.paginas.config = paginas;
    editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false));
    editor.storage.paginas.repaginar?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, chave]);
  useEffect(() => () => clearTimeout(timerSumario.current), []);
  useGuardarAoSair(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    if (editor && !editor.isDestroyed) aoMudarRef.current(editor.getHTML());
  });
  const alturas = editor && divisao ? estadoDasPaginas(editor.state).alturas : [];
  const total = alturas.reduce((a, b) => a + b, 0);
  return (
    <div className={["doc-papel", inteiras && !corrida ? "inteiras" : "", corrida ? "corrida" : ""].filter(Boolean).join(" ")}
      style={{ ...varsDaPagina(config, inteiras), "--pg-total": `calc(${total}px + ${Math.max(0, alturas.length - 1)} * var(--pg-vao))` } as React.CSSProperties}>
      {editor && !corrida && <MarcasDasPaginas editor={editor} config={config} />}
      <EditorContent editor={editor} className="doc-texto" />
    </div>
  );
}

export function DocumentoAberto({ caderno, abas, aoTrocar, aoFecharAba, aoFechar }: { caderno: Caderno; abas: Caderno[]; aoTrocar: (c: Caderno) => void; aoFecharAba: (id: string) => void; aoFechar: () => void }) {
  useEntrarImersivo();
  const temaCaderno = useTemaCaderno();
  const [pagina, setPagina] = useState<PaginaCaderno | null>(null);
  const [cena, setCena] = useState<Cena | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [zoom, setZoom] = useState(() => {
    try { const z = Number(localStorage.getItem("documento-zoom")); return z >= 0.5 && z <= 2 ? z : 1; } catch { return 1; }
  });
  const mudarZoom = (z: number) => { const n = Math.min(2, Math.max(0.5, Math.round(z * 10) / 10)); setZoom(n); try { localStorage.setItem("documento-zoom", String(n)); } catch { /* ignora */ } };
  const [editor, setEditor] = useState<Editor | null>(null);
  const [formatando, setFormatando] = useState(false);
  // Ver as folhas inteiras (com as margens) ou o texto corrido com um fio entre as páginas.
  const [inteiras, setInteiras] = useState(() => { try { return localStorage.getItem("documento-folhas") === "1"; } catch { return false; } });
  const verInteiras = (v: boolean) => { setInteiras(v); try { localStorage.setItem("documento-folhas", v ? "1" : "0"); } catch { /* ignora */ } };
  const htmlRef = useRef("");

  // Carrega a primeira página (a do texto). Documentos da 0.50 com várias páginas de
  // texto: o texto de todas é juntado na primeira, uma vez, na ordem.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const pgs = await api.listarPaginasCaderno(caderno.id);
        if (!pgs.length || !vivo) return;
        const cenas = await Promise.all(pgs.map((p) => api.carregarCenaCaderno(p.id).then(lerCena)));
        let c = cenas[0];
        const extras = cenas.slice(1).map((x) => x.documento ?? "").filter(Boolean);
        if (extras.length) {
          c = { ...c, documento: [c.documento ?? "", ...extras].join("") };
          await api.salvarCenaCaderno(pgs[0].id, serializarCena(c));
          for (let i = 1; i < pgs.length; i++) if (cenas[i].documento) await api.salvarCenaCaderno(pgs[i].id, serializarCena({ ...cenas[i], documento: "" }));
        }
        if (!vivo) return;
        htmlRef.current = c.documento ?? "";
        setPagina(pgs[0]);
        setCena(c);
      } catch (e) {
        setErro(mensagem(e));
      }
    })();
    return () => { vivo = false; };
  }, [caderno.id]);

  const config = useMemo(() => lerConfigDocumento((pagina?.papel as { documento?: unknown } | null)?.documento), [pagina]);
  const guardarTexto = (html: string) => {
    htmlRef.current = html;
    if (!pagina || !cena) return;
    const nova = { ...cena, documento: html };
    setCena(nova);
    void api.salvarCenaCaderno(pagina.id, serializarCena(nova)).catch((e) => setErro(mensagem(e)));
  };
  // A tela muda na hora; o que se grava espera um pouco (o cabeçalho muda a cada letra).
  const timerConfig = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gravarConfig = useRef<(() => unknown) | null>(null);
  useGuardarAoSair(() => gravarConfig.current?.());
  const [configTela, setConfigTela] = useState<ConfigDocumento | null>(null);
  const mudarConfig = (c: ConfigDocumento) => {
    if (!pagina) return;
    setConfigTela(c);
    clearTimeout(timerConfig.current);
    gravarConfig.current = () => {
      clearTimeout(timerConfig.current);
      gravarConfig.current = null;
      const nova = { ...pagina, papel: { ...((pagina.papel as object) ?? {}), texto: true, documento: c } };
      setPagina(nova);
      setConfigTela(null);
      return api.salvarPaginaCaderno(nova).catch((e) => setErro(mensagem(e)));
    };
    timerConfig.current = setTimeout(() => void gravarConfig.current?.(), 600);
  };
  const vista = configTela ?? config;
  const te2 = t.enviar;
  const meusEstilos = useMeusEstilos();
  const exportar = async (id: string): Promise<ArquivoPronto | null> => {
    if (!editor || editor.isDestroyed) return null;
    const html = editor.getHTML();
    if (id === "txt") return { nome: nomeDeArquivo(caderno.nome, "txt"), tipo: "text/plain;charset=utf-8", dados: new Blob([textoSimples(html)], { type: "text/plain;charset=utf-8" }), filtro: { nome: "Texto", extensao: "txt" } };
    if (id === "word") {
      const { gerarDocx } = await import("../exportar/docx");
      const blob = await gerarDocx(editor.getJSON(), vista, meusEstilos, caderno.nome);
      return { nome: nomeDeArquivo(caderno.nome, "docx"), tipo: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", dados: blob, filtro: { nome: "Word", extensao: "docx" } };
    }
    if (id === "md") return { nome: nomeDeArquivo(caderno.nome, "md"), tipo: "text/markdown;charset=utf-8", dados: new Blob([await markdown(html)], { type: "text/markdown;charset=utf-8" }), filtro: { nome: "Markdown", extensao: "md" } };
    const { gerarPdf } = await import("../exportar/pdf");
    const paginas = await medirDocumento(editor, vista);
    const r = await gerarPdf(paginas, { titulo: caderno.nome });
    return {
      nome: nomeDeArquivo(caderno.nome, "pdf"), tipo: "application/pdf", dados: r.bytes, filtro: { nome: "PDF", extensao: "pdf" },
      aviso: r.aproximadas.length ? te2.aproximadas(r.aproximadas.join(", ")) : undefined,
    };
  };
  const envio = useEnviar({ opcoes: [{ id: "pdf", nome: te2.pdf }, { id: "word", nome: te2.word }, { id: "txt", nome: te2.txt }, { id: "md", nome: te2.md }], aoEscolher: exportar, google: { pdf: "pdf", word: "word" } });
  const { aberto: balao, abrir, fechar } = useBalao<"menu" | "partes">();
  const vars = varsDoDocumento(vista) as React.CSSProperties;

  // As ferramentas na margem, como na folha do caderno (no celular, no pé, e o texto só corre).
  const { lado, escolhido, mudar: mudarLado, estreita } = useLadoMargem();
  const [soFolha, setSoFolha] = useState(false);
  const abrirParte = useRef<((q: QualTexto | "referencia") => void) | null>(null);
  const tela = useRef<HTMLDivElement>(null), rolagem = useRef<HTMLDivElement>(null);
  const emFolhas = inteiras && !estreita;
  useCorDoPapel(tela, emFolhas ? "" : "#ffffff");
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.(".react-aria-ModalOverlay")) return;
      const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey, k = e.key.toLowerCase();
      if (ctrl && (k === "f" || k === "h")) { e.preventDefault(); e.stopPropagation(); abrirParte.current?.("procurar"); }
      // Com a barrinha do trecho à vista, o primeiro Esc é dela.
      else if (e.key === "Escape" && soFolha && !document.querySelector(".menu-flutuante") && !(e.target as HTMLElement | null)?.closest?.("[role='dialog']")) setSoFolha(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [soFolha]);

  // Abre onde a pessoa parou, e vai guardando onde ela está.
  const onde = useOndeNoTexto(editor, rolagem, estreita);
  const [parou, setParou] = useState<OndeParou | null | undefined>(undefined);
  const [posta, setPosta] = useState(false), mexeu = useRef(false);
  useEffect(() => { let vivo = true; void lerOnde().then((o) => { if (vivo) setParou(o[caderno.id] ?? null); }); return () => { vivo = false; }; }, [caderno.id]);
  useEffect(() => {
    if (!editor || parou === undefined) return;
    const ir = () => { if (!mexeu.current && !editor.isDestroyed && rolagem.current && parou?.pos) rolarAte(editor, rolagem.current, parou.pos); };
    if (parou?.pos && !editor.isDestroyed) editor.commands.setTextSelection(Math.min(parou.pos, editor.state.doc.content.size));
    ir();
    // As letras e as páginas ainda estão se ajeitando: acerta de novo, se a pessoa não mexeu.
    const ids = [250, 700].map((ms) => setTimeout(ir, ms));
    const fim = setTimeout(() => setPosta(true), 750);
    return () => { ids.forEach(clearTimeout); clearTimeout(fim); };
  }, [editor, parou]);
  // O que a procura achou: vai até lá e marca as palavras por uns segundos.
  useAchado(caderno.id, !!editor, (a) => {
    if (a.onde !== "texto") return;
    mexeu.current = true;
    void mostrarAchado(() => rolagem.current, () => (editor && !editor.isDestroyed ? editor.view.dom : null), a);
  });
  // Enquanto as páginas se ajeitam, vale o lugar de antes: quem abre e sai logo não o perde.
  const aqui = posta ? { n: onde.pagina, total: onde.total, pos: onde.pos } : { n: parou?.n ?? 1, total: parou?.total ?? 1, pos: parou?.pos };
  useGuardarOnde(caderno.id, pagina && parou !== undefined ? { pagina: pagina.id, ...aqui } : null, [pagina, onde, posta, parou]);

  // Foto da lousa: o texto entra onde o cursor está, ou vira outro documento ou quadro.
  const [, refazerFoto] = useReducer((n: number) => n + 1, 0);
  const foto = useFoto({
    onde: "documento",
    aoUsar: async (destino, leitura, fotos) => {
      if (!editor || !pagina) return;
      if (destino === "foto") { for (const f of fotos) editor.chain().focus().setImage({ src: await reduzirImagem(f.url, 1400), alt: f.nome.replace(/\.[^.]+$/, "") }).run(); return; }
      if (destino !== "aqui") { const c = await criarDaFoto(destino, leitura, fotos, { cor: caderno.capa.tipo === "cor" ? caderno.capa.valor : "ceu", pastaId: caderno.pastaId }); avisarMudanca(); aoTrocar(c); return; }
      const guardadas = await guardarFotos(caderno.id, fotos);
      const nova = { ...pagina, papel: { ...(pagina.papel as object), texto: true, fotos: [...fotosDe(pagina.papel), ...guardadas.map((f) => f.anexoId)] } };
      await api.salvarPaginaCaderno(nova);
      setPagina(nova);
      editor.chain().focus().insertContent(textoDaFoto(leitura!.html, guardadas).html).run();
      marcarLida(pagina.id);
    },
  });
  const ia = useIaNoTexto({ editor, aoFoto: foto.escolher, aoReferencia: () => abrirParte.current?.("referencia"), irAte: (pos) => { mexeu.current = true; if (editor && rolagem.current) rolarAte(editor, rolagem.current, pos); } });
  // Gravar a aula, ligada ao que se escreve. Ouvindo com "Tocar no texto", o texto só recebe o toque
  // (no iPad, o teclado não sobe); desligando, volta a escrever.
  const recado = useRecado();
  const aula = useAula(caderno, { documento: true, porHtml: (html) => { if (editor && !editor.isDestroyed) { editor.chain().insertContentAt(editor.state.doc.content.size, html).run(); recado(te.postoNoFim); } } });
  const ouvirNoTexto = useDoTocador((e) => e?.cadernoId === caderno.id && e.toque);
  useTextoComAula(editor);
  useEffect(() => {
    if (!editor || editor.isDestroyed || !ouvirNoTexto) return;
    editor.setEditable(false, false);
    return () => { if (!editor.isDestroyed) editor.setEditable(true, false); };
  }, [editor, ouvirNoTexto]);
  const tocarNoTexto = (e: React.MouseEvent) => {
    if (!ouvirNoTexto) return;
    const em = Number((e.target as HTMLElement).closest<HTMLElement>("[data-em]")?.dataset.em);
    if (!em || !ouvirEscrita(em)) recado(em ? t.aula.foraDaAula : t.aula.nadaAqui);
  };
  const verPartes = () => {
    if (!editor || editor.isDestroyed) return null;
    const partes = partesDoTexto(editor), aqui = parteEm(partes, onde.pos + 1);
    const texto = editor.state.doc.textBetween(0, editor.state.doc.content.size, " ", " ");
    const palavras = (texto.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length, letras = texto.replace(/\s+/g, " ").trim().length;
    return (
      <>
        <h2>{te.partes.titulo}</h2>
        {partes.length > 0 && (
          <div className="cad-lista doc-partes">
            {partes.map((p, i) => (
              <button key={p.pos} type="button" className={i === aqui ? "cad-linha ligada" : "cad-linha"} data-nivel={p.nivel} aria-current={i === aqui || undefined}
                onClick={() => { fechar(); mexeu.current = true; editor.commands.setTextSelection(p.pos + 1); if (rolagem.current) rolarAte(editor, rolagem.current, p.pos + 1); }}>
                <span>{p.numero ? `${p.numero} ` : ""}{p.texto}</span>{!estreita && <small>{p.pagina}</small>}
              </button>
            ))}
          </div>
        )}
        {!partes.length && <p className="cad-ajuda">{te.partes.vazio}</p>}
        <p className="cad-ajuda">{te.partes.palavras(palavras)} {te.partes.letras(letras)}</p>
      </>
    );
  };

  return (
    <div ref={tela} className={`documento-tela lado-${lado}${emFolhas ? " em-folhas" : ""}${soFolha ? " so-folha" : ""}`} style={temaCaderno.estilo} onPointerDownCapture={() => { mexeu.current = true; }} onWheelCapture={() => { mexeu.current = true; }} onKeyDownCapture={() => { mexeu.current = true; }}>
      {!soFolha && <div className="cad-alto">
        <BotaoCad desenho="voltar" nome={t.voltarEstante} className="cad-voltar" aoTocar={aoFechar} />
        <AbasCadernos abas={abas} atual={caderno} aoTrocar={aoTrocar} aoFecharAba={aoFecharAba} />
        {zoom !== 1 && <button type="button" className="cad-onde" onClick={() => mudarZoom(1)} aria-label={t.zoom.voltar(Math.round(zoom * 100))}>{tm.zoom(Math.round(zoom * 100))}</button>}
        {editor && (
          <button type="button" className="cad-onde" aria-haspopup="dialog" aria-expanded={balao?.qual === "partes"} aria-label={estreita ? te.partes.titulo : te.partes.pagina(onde.pagina, onde.total)} onMouseDown={(e) => e.preventDefault()} onClick={(e) => abrir("partes", e)}>
            {estreita ? <b>{te.partes.semPaginas}</b> : <>{tm.paginaAntes}<b>{onde.pagina}</b>{tm.paginaDepois(onde.total)}</>}
          </button>
        )}
        <BotaoCad desenho="pontos" nome={tm.menu} balao aberto={balao?.qual === "menu"} aoTocar={(e) => abrir("menu", e)} />
        <BotaoCad desenho="cheia" nome={te.soTexto} className="so-largo" aoTocar={() => { fechar(); setSoFolha(true); }} />
      </div>}
      {balao?.qual === "partes" && <Balao aberto={balao} lado="cima" rotulo={te.partes.titulo} aoFechar={fechar}>{verPartes()}</Balao>}
      {balao?.qual === "menu" && (
        <Balao aberto={balao} lado="cima" rotulo={tm.menu} aoFechar={fechar}>
          <h2>{tm.tamanhoNaTela}</h2>
          <div className="cad-zoom">
            <BotaoCad desenho="menos" nome={te.zoomMenos} desligado={zoom <= 0.5} aoTocar={() => mudarZoom(zoom - 0.1)} />
            <button type="button" onClick={() => mudarZoom(1)} aria-label={t.zoom.voltar(Math.round(zoom * 100))}>{Math.round(zoom * 100)}%</button>
            <BotaoCad desenho="mais" nome={te.zoomMais} desligado={zoom >= 2} aoTocar={() => mudarZoom(zoom + 0.1)} />
          </div>
          <div className="cad-lista">
            {!estreita && <LinhaBalao desenho="duas" nome={te.pagina.inteiras} ajuda={te.baloes.inteirasAjuda} ligado={inteiras} aoTocar={() => verInteiras(!inteiras)} />}
            <LinhaBalao desenho="lupa" nome={te.baloes.procurar} aoTocar={() => { fechar(); abrirParte.current?.("procurar"); }} />
            {aula.linhaLista(fechar)}
            {fotosDe(pagina?.papel).length > 0 && <LinhaBalao desenho="foto" nome={t.foto.deOnde} ajuda={t.foto.deOndeAjuda} aoTocar={() => { fechar(); marcarLida(pagina!.id); refazerFoto(); }} />}
            <LinhaBalao desenho="inteira" nome={te.baloes.folha} ajuda={te.baloes.folhaAjuda} aoTocar={() => { fechar(); abrirParte.current?.("folha"); }} />
            {estreita && <LinhaBalao desenho="cheia" nome={te.soTexto} aoTocar={() => { fechar(); setSoFolha(true); }} />}
            <LinhaBalao desenho="tudo" nome={tm.menuApp} aoTocar={() => { fechar(); window.dispatchEvent(new Event(ABRIR_MENU)); }} />
          </div>
          {!estreita && (
            <>
              <h2>{t.config.posBarra}</h2>
              <Fileira rotulo={t.config.posBarra} valor={escolhido} aoMudar={mudarLado} opcoes={LADOS_MARGEM.map((l) => ({ valor: l, nome: t.config.posicoes[l] }))} />
            </>
          )}
          <h2>{tm.enviar}</h2>
          <div className="cad-lista">{envio.itens.map((o) => <LinhaBalao key={o.id} desenho="enviar" nome={o.nome} desligado={envio.ocupado || !editor} aoTocar={() => { fechar(); envio.escolher(o.id); }} />)}</div>
        </Balao>
      )}
      {envio.janelas}
      {foto.tela}
      {ia.tela(lado)}
      {pagina && <ConferirFoto raiz={tela} pagina={pagina.id} fotos={fotosDe(pagina.papel)} aberto={ehRecente(pagina.id)} aoFechar={refazerFoto} />}
      {editor && <JanelaFormatar editor={editor} aberta={formatando} aoFechar={() => setFormatando(false)} config={vista} aoConfig={mudarConfig} />}
      {aula.faixa}
      {erro && <div className="leitor-aviso"><Aviso>{erro}</Aviso></div>}
      <div className={`caderno-miolo pos-${lado}`}>
        {aula.telas}
        <div className="documento-area">
          <div ref={rolagem} className={ouvirNoTexto ? "documento-rolagem ouvindo" : "documento-rolagem"} onClick={tocarNoTexto}>
            <div className={estreita ? "documento-folhas corridas" : "documento-folhas"} style={{ ...vars, zoom }}>
              {cena && pagina && <EditorPaginado key={pagina.id} html={htmlRef.current} config={vista} inteiras={inteiras} corrida={estreita} aoMudar={guardarTexto} aoEditor={setEditor} />}
            </div>
          </div>
        </div>
        {editor && (
          <MargemTexto editor={editor} lado={lado} estreita={estreita} oculta={soFolha} abrirDeFora={abrirParte} ia={ia.margem}
            doc={{ config: vista, aoConfig: mudarConfig, inteiras, aoInteiras: estreita ? undefined : verInteiras, aoFormatar: () => setFormatando(true), aoFoto: foto.escolher, linhaGravar: aula.linhaGravar }} />
        )}
      </div>
      {soFolha && <BotaoCad desenho="estilo" nome={tm.sairCheia} className="cad-volta" aoTocar={() => setSoFolha(false)} />}
    </div>
  );
}
