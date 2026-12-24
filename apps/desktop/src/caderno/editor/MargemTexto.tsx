// As ferramentas do texto: na margem do documento, ou numa tira de uma linha só, perto da caixa
// de texto e no alto da página de texto do caderno. Mais a barrinha que aparece ao escolher um trecho.
import type { Editor } from "@tiptap/react";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Nanquim } from "../../app/secoes";
import type { DesenhoNanquim } from "../../icones/nanquim";
import { textos } from "../../textos/pt-BR";
import { BotaoCad, useBalao, type LadoMargem } from "../Margem";
import { avisarTextoAtivo } from "./ativo";
import { BaloesTexto, segurarCursor, type OpcoesDocumento, type QualTexto } from "./BaloesTexto";
import { useFormato, type Formato } from "./formato";
import { useMenuFlutuante, useMenuFlutuanteLigado } from "./menuFlutuante";

const t = textos.caderno.editor;
const tb = t.baloes;
const tr = textos.rico;

/** Os balões abrem ao lado da margem; fora dela, para onde há mais espaço. */
const ladoDo = (de: HTMLElement, margem: LadoMargem): LadoMargem =>
  de.closest(".cad-margem") ? margem : de.getBoundingClientRect().top > window.innerHeight * 0.55 ? "baixo" : "cima";

export function MargemTexto({ editor, lado, estreita, oculta, doc, ia, abrirDeFora }: {
  editor: Editor; lado: LadoMargem; estreita: boolean; doc: OpcoesDocumento;
  /** Só a folha: as ferramentas saem da tela; a barrinha do trecho continua. */
  oculta?: boolean;
  /** Para o menu do alto e os atalhos abrirem uma parte (procurar, folha). */
  abrirDeFora: RefObject<((q: QualTexto | "referencia") => void) | null>;
  ia?: { aberta: boolean; aoTocar: (e: React.MouseEvent<HTMLElement>) => void };
}) {
  const f = useFormato(editor, { norma: doc.config.conjunto === "apa" ? "apa" : "abnt" });
  const balao = useBalao<QualTexto>();
  const { aberto, abrir, fechar } = balao, { e, c } = f;
  const barra = useRef<HTMLDivElement>(null);
  abrirDeFora.current = (q) => {
    if (q === "referencia") { f.abrirReferencia(); return; }
    const de = barra.current?.querySelector<HTMLElement>("[data-parte=estojo]") ?? document.querySelector<HTMLElement>(".documento-tela .cad-volta");
    if (de) balao.abrirEm(q, de);
  };
  const vertical = lado === "esquerda" || lado === "direita";
  const b = (qual: QualTexto, desenho: DesenhoNanquim, nome: string, ativo?: boolean) =>
    <BotaoCad desenho={desenho} nome={nome} ativo={ativo} parte={qual} balao aberto={aberto?.qual === qual} aoTocar={(ev) => abrir(qual, ev)} />;
  return (
    <>
      {!oculta && <div ref={barra} className={`cad-margem ${lado}`} role="toolbar" aria-label={tb.titulo} aria-orientation={vertical ? "vertical" : "horizontal"}>
        {b("letra", "estilo", tb.letraEEstilo)}
        <BotaoCad desenho="negrito" nome={`${tr.negrito} (Ctrl + B)`} ativo={e.b} aoTocar={() => c().toggleBold().run()} />
        {b("marca", "marcatexto", t.marcaTexto, e.marcado)}
        {b("listas", e.numerada ? "numerada" : e.tarefas ? "tarefas" : "listas", tb.listas, e.lista || e.numerada || e.tarefas)}
        {b("por", "mais", tb.por)}
        {b("estojo", "estojo", tb.estojo)}
        <span className="cad-folga fim" aria-hidden="true" />
        {ia && <BotaoCad desenho="conversa" nome={textos.caderno.margem.ia} balao aberto={ia.aberta} aoTocar={(ev) => { fechar(); ia.aoTocar(ev); }} />}
        <BotaoCad desenho="desfazer" nome={t.desfazer} desligado={!e.desfazer} aoTocar={() => c().undo().run()} />
        {!estreita && <BotaoCad desenho="refazer" nome={t.refazer} desligado={!e.refazer} aoTocar={() => c().redo().run()} />}
      </div>}
      <Resto f={f} lado={lado} balao={balao} doc={doc} ia={ia} />
    </>
  );
}

/** Uma linha só, dentro do caderno. `extra`: o que é da caixa (letra maior, fundo, apagar, pronto). */
export function TiraTexto({ editor, tamanhoCss, extra }: { editor: Editor; tamanhoCss?: (pt: number) => string; extra?: ReactNode }) {
  const f = useFormato(editor, { tamanhoCss });
  const balao = useBalao<QualTexto>();
  const { aberto, abrir } = balao, { e, c } = f;
  // O Desfazer da margem do caderno passa a valer para o texto enquanto a pessoa escreve.
  useEffect(() => { avisarTextoAtivo(editor, e.desfazer, e.refazer); }, [editor, e.desfazer, e.refazer]);
  useEffect(() => () => avisarTextoAtivo(null), [editor]);
  const b = (qual: QualTexto, desenho: DesenhoNanquim, nome: string, ativo?: boolean) =>
    <BotaoCad desenho={desenho} nome={nome} ativo={ativo} balao aberto={aberto?.qual === qual} aoTocar={(ev) => abrir(qual, ev)} />;
  return (
    <>
      <div className="cad-tira-linha" role="toolbar" aria-label={tb.titulo} onMouseDown={segurarCursor}>
        {b("letra", "estilo", tb.letraEEstilo)}
        <BotaoCad desenho="negrito" nome={`${tr.negrito} (Ctrl + B)`} ativo={e.b} aoTocar={() => c().toggleBold().run()} />
        <BotaoCad desenho="italico" className="so-largo" nome={`${tr.italico} (Ctrl + I)`} ativo={e.i} aoTocar={() => c().toggleItalic().run()} />
        <BotaoCad desenho="sublinhado" className="so-largo" nome={`${tr.sublinhado} (Ctrl + U)`} ativo={e.u} aoTocar={() => c().toggleUnderline().run()} />
        {b("marca", "marcatexto", t.marcaTexto, e.marcado)}
        {b("listas", e.numerada ? "numerada" : e.tarefas ? "tarefas" : "listas", tb.listas, e.lista || e.numerada || e.tarefas)}
        {b("por", "mais", tb.por)}
        {b("estojo", "estojo", tb.estojo)}
        {extra}
      </div>
      <Resto f={f} lado="cima" balao={balao} semBarrinha={!!extra} />
    </>
  );
}

/** Os balões, as janelas e a barrinha do trecho escolhido. */
function Resto({ f, lado, balao, doc, ia, semBarrinha }: { /** A caixa de texto já tem a tira encostada nela. */ semBarrinha?: boolean; f: Formato; lado: LadoMargem; balao: ReturnType<typeof useBalao<QualTexto>>; doc?: OpcoesDocumento; ia?: { aberta: boolean; aoTocar: (e: React.MouseEvent<HTMLElement>) => void } }) {
  const { aberto, abrir, fechar, trocar } = balao, { e, c } = f;
  const barra = useRef<HTMLDivElement>(null);
  const flutuante = useMenuFlutuante(f.editor, useMenuFlutuanteLigado() && !semBarrinha, barra);
  // Com um balão aberto por outra ferramenta, a barrinha sai da frente.
  // Aberto pela barrinha, o balão não cobre nem ela nem o trecho escolhido.
  const daBarrinha = !!aberto && !!barra.current?.contains(aberto.de);
  const trecho = () => {
    const r = barra.current?.getBoundingClientRect(), { from, to } = f.editor.state.selection;
    if (!r?.width) return null;
    try {
      const a = f.editor.view.coordsAtPos(from), b = f.editor.view.coordsAtPos(to);
      return { left: r.left, right: r.right, top: Math.min(r.top, a.top), bottom: Math.max(r.bottom, b.bottom) };
    } catch { return r; }
  };
  const visivel = flutuante.visivel && (!aberto || daBarrinha);
  const b = (desenho: DesenhoNanquim, nome: string, aoTocar: (ev: React.MouseEvent<HTMLButtonElement>) => void, ativo?: boolean) =>
    <button type="button" className="cad-sel-b so-icone" aria-label={nome} title={nome} aria-pressed={ativo} onClick={aoTocar}><Nanquim desenho={desenho} className="cad-ic" /></button>;
  return (
    <>
      {visivel && createPortal(
        <div ref={barra} className="menu-flutuante cad-sel" role="toolbar" aria-label={t.flutuante.titulo} onMouseDown={segurarCursor} onPointerDown={(ev) => ev.stopPropagation()}
          style={flutuante.lugar ? { left: flutuante.lugar.left, top: flutuante.lugar.top } : { left: -9999, top: -9999 }}>
          {b("negrito", `${tr.negrito} (Ctrl + B)`, () => c().toggleBold().run(), e.b)}
          {b("italico", `${tr.italico} (Ctrl + I)`, () => c().toggleItalic().run(), e.i)}
          {b("sublinhado", `${tr.sublinhado} (Ctrl + U)`, () => c().toggleUnderline().run(), e.u)}
          {b("marcatexto", t.marcaTexto, f.alternarMarca, e.marcado)}
          {b("link", t.link, (ev) => abrir("link", ev), e.linkAtivo)}
          {b("fita", textos.caderno.fita.cobrirTrecho, f.alternarCoberto, e.coberto)}
          <button type="button" className="cad-sel-b" aria-haspopup="dialog" aria-expanded={aberto?.qual === "soLetra"} onClick={(ev) => abrir("soLetra", ev)}><Nanquim desenho="estilo" className="cad-ic" />{tb.letra}</button>
          {ia && <button type="button" className="cad-sel-b" aria-haspopup="dialog" aria-expanded={ia.aberta} onClick={(ev) => { fechar(); ia.aoTocar(ev); }}><Nanquim desenho="conversa" className="cad-ic" />{textos.caderno.margem.selecao.ia}</button>}
        </div>, document.body)}
      {aberto && <BaloesTexto f={f} aberto={aberto} lado={ladoDo(aberto.de, lado)} doc={doc} evitar={daBarrinha ? trecho : undefined} aoTrocar={trocar} aoFechar={fechar} />}
      {f.janelas}
    </>
  );
}
