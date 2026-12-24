// A barrinha do que está selecionado: cinco ações por extenso (virar texto, cor, duplicar,
// IA, apagar) e "mais", com o resto. Fica perto da seleção, por cima de tudo, sem sair da
// tela. Quem sabe fazer cada ação é a tela do caderno; aqui é só o desenho e o lugar.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Nanquim } from "../app/secoes";
import type { DesenhoNanquim } from "../icones/nanquim";
import { textos } from "../textos/pt-BR";
import { LinhaBalao, Tintas } from "./Margem";

const t = textos.caderno;
const ts = t.margem.selecao;

/** Tons claros para dentro das formas: o que está escrito nelas continua legível. */
const CLARAS = ["#fbe7a8", "#f3cfc2", "#cfe0ee", "#d3e5c6"];

/** O que dá para fazer com a seleção (null = não se aplica ao que está selecionado). */
export interface AcoesArea {
  copiar: () => void; recortar: () => void; colar: () => void; duplicar: () => void; acrescentar: () => void;
  /** Só quando uma imagem está selecionada (sozinha). */
  imagem: null | { recortar: () => void; fundo: () => void; girar: () => void; espelhar: () => void; trocar: () => void };
  virarTexto: null | (() => void);
  /** Só numa caixa (texto ou forma fechada): escrever dentro dela. */
  escrever: null | (() => void);
  /** A IA está lendo a letra agora. */
  lendo: boolean;
  ia: () => void;
  cor: null | { atual: string; guardadas: string[]; mudar: (c: string) => void };
  /** Só com formas fechadas na seleção: a cor de dentro ("" = vazada). */
  preencher: null | { atual: string; guardadas: string[]; mudar: (c: string) => void };
  guardar: () => void;
  /** Ligar a uma página, a um caderno ou a um site (o nome de onde já leva, se houver). */
  ligar: () => void; ligado: string;
}

export interface OrdemSelecao {
  tudo: (frente: boolean) => void; nivel: (frente: boolean) => void;
  agrupar: null | (() => void); desagrupar: null | (() => void);
}

/** Onde a seleção está na tela (o meio, a beirada de cima e a de baixo). */
export interface AncoraSelecao { meio: number; cima: number; baixo: number }

export function BarraSelecao({ ancora, area, ordem, somando, aoApagar }: {
  ancora: AncoraSelecao; area: AcoesArea; ordem: OrdemSelecao; somando: boolean; aoApagar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState<"cor" | "mais" | null>(null);
  const [medida, setMedida] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (el.offsetWidth !== medida?.w || el.offsetHeight !== medida?.h)) setMedida({ w: el.offsetWidth, h: el.offsetHeight });
  });
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(null); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setAberto(null); } };
    window.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla, true);
    return () => { window.removeEventListener("pointerdown", fora, true); window.removeEventListener("keydown", tecla, true); };
  }, [aberto]);
  const w = medida?.w ?? 420, h = medida?.h ?? 46;
  // Dentro da folha: não cobre a margem das ferramentas (de lado ou embaixo). Sem espaço, usa a tela.
  const vao = document.querySelector(".caderno-area")?.getBoundingClientRect();
  const cabe = !!vao && vao.width >= w + 16;
  const ini = cabe ? vao.left : 0, larg = cabe ? vao.right : window.innerWidth, alt = Math.min(vao?.bottom ?? Infinity, window.innerHeight);
  const x = Math.max(ini + 8, Math.min(ancora.meio - w / 2, larg - w - 8));
  // Embaixo da seleção; se não couber, em cima (depois da alça de girar); se nem assim, no pé da tela.
  let y = ancora.baixo + 14;
  if (y + h > alt - 4) y = alt - h - 4 >= ancora.baixo ? alt - h - 4 : ancora.cima - h - 52;
  if (y < 60) y = alt - h - 16;
  const paraCima = y > alt * 0.5;
  const feito = (f: () => void) => () => { setAberto(null); f(); };
  const botao = (nome: string, desenho: DesenhoNanquim, aoTocar: () => void, extra: { aberto?: boolean; desligado?: boolean; soIcone?: boolean } = {}): ReactNode => (
    <button type="button" className={extra.soIcone ? "cad-sel-b so-icone" : "cad-sel-b"} aria-label={extra.soIcone ? nome : undefined} title={extra.soIcone ? nome : undefined} disabled={extra.desligado}
      aria-haspopup={extra.aberto === undefined ? undefined : "dialog"} aria-expanded={extra.aberto} onClick={aoTocar}>
      <Nanquim desenho={desenho} className="cad-ic" />{!extra.soIcone && <span>{nome}</span>}
    </button>
  );
  return (
    <div ref={ref} className={paraCima ? "cad-sel para-cima" : "cad-sel"} role="toolbar" aria-label={t.selecao.acoes} style={{ left: x, top: y, visibility: medida ? undefined : "hidden" }}>
      {area.escrever && botao(ts.escrever, "lapis", area.escrever)}
      {area.virarTexto && botao(area.lendo ? ts.lendo : ts.virarTexto, "texto", area.virarTexto, { desligado: area.lendo })}
      {area.cor && botao(ts.cor, "gota", () => setAberto((a) => (a === "cor" ? null : "cor")), { aberto: aberto === "cor" })}
      {area.imagem && botao(t.imagem.recortar, "recortar", area.imagem.recortar)}
      {area.imagem && botao(t.imagem.tirarFundo, "tirarfundo", area.imagem.fundo)}
      {botao(t.selecao.duplicar, "duplicar", area.duplicar)}
      {botao(ts.ia, "conversa", area.ia)}
      {botao(ts.apagar, "lixeira", aoApagar)}
      {botao(ts.mais, "pontos", () => setAberto((a) => (a === "mais" ? null : "mais")), { aberto: aberto === "mais", soIcone: true })}
      {aberto === "cor" && area.cor && (
        <div className="cad-sel-balao" role="dialog" aria-label={ts.cor}>
          {area.preencher && <p className="cad-sel-titulo">{ts.contorno}</p>}
          <Tintas cor={area.cor.atual} guardadas={area.cor.guardadas} aoCor={(c) => { area.cor?.mudar(c); }} aoPrevia={() => {}} />
          {area.preencher && (
            <>
              <p className="cad-sel-titulo">{ts.dentro}</p>
              <Tintas cor={area.preencher.atual} guardadas={[...CLARAS, ...area.preencher.guardadas.slice(0, 3)]} aoCor={(c) => { area.preencher?.mudar(c); }} aoPrevia={() => {}} />
              <LinhaBalao nome={ts.vazada} ligado={!area.preencher.atual} aoTocar={() => area.preencher?.mudar("")} />
            </>
          )}
        </div>
      )}
      {aberto === "mais" && (
        <div className="cad-sel-balao" role="dialog" aria-label={ts.mais}>
          <div className="cad-sel-pares">
            <button type="button" onClick={feito(area.copiar)}>{t.selecao.copiar}</button>
            <button type="button" onClick={feito(area.recortar)}>{t.selecao.recortar}</button>
            <button type="button" onClick={feito(area.colar)}>{t.selecao.colar}</button>
          </div>
          {area.imagem && (
            <div className="cad-sel-pares">
              <button type="button" title={t.imagem.girarDica} onClick={area.imagem.girar}>{t.imagem.girar}</button>
              <button type="button" title={t.imagem.espelharDica} onClick={area.imagem.espelhar}>{t.imagem.espelhar}</button>
              <button type="button" title={t.imagem.trocarDica} onClick={feito(area.imagem.trocar)}>{t.imagem.trocar}</button>
            </div>
          )}
          <LinhaBalao desenho="mais" nome={t.margem.somar} ajuda={t.margem.somarAjuda} ligado={somando} aoTocar={feito(area.acrescentar)} />
          {ordem.agrupar && <LinhaBalao desenho="juntar" nome={ts.agrupar} ajuda={ts.agruparAjuda} aoTocar={feito(ordem.agrupar)} />}
          {ordem.desagrupar && <LinhaBalao desenho="separar" nome={ts.desagrupar} aoTocar={feito(ordem.desagrupar)} />}
          <LinhaBalao desenho="link" nome={t.ligacao.abrir} ajuda={area.ligado ? t.ligacao.hoje(area.ligado) : t.ligacao.ajuda} aoTocar={feito(area.ligar)} />
          <LinhaBalao desenho="adesivo" nome={ts.guardar} ajuda={ts.guardarAjuda} aoTocar={feito(area.guardar)} />
          <p className="cad-sel-titulo">{ts.ordem}</p>
          <div className="cad-sel-pares">
            <button type="button" title={t.laco.paraFrente} onClick={() => ordem.tudo(true)}>{ts.frente}</button>
            <button type="button" title={t.selecao.umNivelFrente} onClick={() => ordem.nivel(true)}>{ts.sobe}</button>
            <button type="button" title={t.selecao.umNivelTras} onClick={() => ordem.nivel(false)}>{ts.desce}</button>
            <button type="button" title={t.laco.paraTras} onClick={() => ordem.tudo(false)}>{ts.tras}</button>
          </div>
        </div>
      )}
    </div>
  );
}
