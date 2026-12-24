import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { api } from "../api";
import { avisarMudanca } from "../dados";
import { usePreferencias } from "../estado";
import { formatarRestante, useFoco } from "../foco/Foco";
import { ArrowLeft, ArrowRight, List, Mic, Search, Timer } from "../icones";
import { SECOES_JUNTAS } from "../preferencias";
import { AvisoSincronia } from "../sincronia/AvisoSincronia";
import { textos } from "../textos/pt-BR";
import { useImersivo } from "./Imersivo";
import { useRecado } from "./Recado";
import { Astro, ICONES, Nanquim, type Secao } from "./secoes";
import { Serra } from "./Serra";

export { ICONES, type Secao };

const tm = textos.moldura;

/** Tela que não é um espaço: a lista de todos os espaços ("Tudo"). */
export type TelaExtra = "mais";
/** Um lugar por onde a pessoa passou (seção e, se for o caso, o projeto aberto ou uma tela extra). */
export type Lugar = { secao: Secao; projeto: string | null; tela?: TelaExtra };

interface Props {
  secao: Secao;
  /** "mais" quando a tela aberta é a lista de todos os espaços. */
  tela?: TelaExtra;
  aoEscolherSecao: (secao: Secao) => void;
  aoMais: () => void;
  aoCapturar: () => void;
  /** Abre "Buscar ou fazer algo" (Ctrl + K). */
  aoBuscar: () => void;
  navegacao: { podeVoltar: boolean; podeAvancar: boolean; voltar: () => void; avancar: () => void };
  children: ReactNode;
}

/**
 * A casca do app: a barra de um lado (embaixo em tela estreita), a faixa do alto com o campo de
 * anotar, e a tela, com a serra no pé. "Hoje" vem sempre primeiro e "Tudo" por último; no meio
 * ficam os espaços que a pessoa pôs na barra.
 */
export function Moldura({ secao, tela, aoEscolherSecao, aoMais, aoCapturar, aoBuscar, navegacao, children }: Props) {
  const { prefs, mudar } = usePreferencias();
  const foco = useFoco();
  const recado = useRecado();
  const { imersivo } = useImersivo();
  const [menuAberto, setMenuAberto] = useState(false);
  const [texto, setTexto] = useState("");

  const naBarra: Secao[] = ["inicio", ...prefs.barra.filter((s) => !prefs.menu.ocultos.includes(s) && !SECOES_JUNTAS[s])];
  // Onde a pessoa está, para marcar na barra: um lugar dela ou, fora dela, "Tudo".
  const alvo = SECOES_JUNTAS[secao] ?? secao;
  const atual: Secao | "mais" = tela ? "mais" : naBarra.includes(alvo) ? alvo : "mais";

  // No caderno aberto a trilha some (a folha precisa do espaço) e volta por um botão, por cima.
  useEffect(() => { if (!imersivo) setMenuAberto(false); }, [imersivo]);
  useEffect(() => {
    if (!menuAberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && setMenuAberto(false);
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [menuAberto]);
  const escolher = (id: Secao) => { aoEscolherSecao(id); setMenuAberto(false); };
  // Tela nova começa do alto (sem isto, ela abria rolada até onde a anterior estava).
  const conteudo = useRef<HTMLElement>(null);
  useEffect(() => { conteudo.current?.scrollTo(0, 0); }, [secao, tela]);

  // Anotar sem sair de onde está: o texto vira uma ideia. O microfone abre a captura completa (voz e IA).
  const anotar = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = texto.trim();
    if (!v) return;
    try { await api.criarIdeia(v); setTexto(""); avisarMudanca(); recado(tm.guardado); }
    catch (x) { recado(x instanceof Error ? x.message : String(x)); }
  };

  const baixo = (
    <Button className="botao-icone" aria-pressed={prefs.baixoEstimulo} aria-label={tm.baixoEstimulo}
      onPress={() => mudar({ baixoEstimulo: !prefs.baixoEstimulo })}>
      <span className="astro" aria-hidden="true"><Nanquim desenho="lua" /></span>
    </Button>
  );

  return (
    <div className={`moldura${imersivo ? " imersivo" : ""}${imersivo && menuAberto ? " menu-aberto" : ""}`}>
      <nav className="trilha" aria-label={tm.lugares}>
        {naBarra.map((id) => (
          <Button key={id} className="lugar" onPress={() => escolher(id)} aria-current={atual === id ? "page" : undefined}>
            <Astro secao={id} />
            <span className="lugar-nome">{textos.secoes[id]}</span>
          </Button>
        ))}
        <span className="trilha-fim">
          {/* Com a faixa do alto escondida (caderno aberto), o baixo estímulo continua à mão aqui. */}
          {imersivo && baixo}
          <Button className="lugar" onPress={() => { aoMais(); setMenuAberto(false); }} aria-current={atual === "mais" ? "page" : undefined}>
            <Astro desenho="tudo" />
            <span className="lugar-nome">{tm.mais}</span>
          </Button>
        </span>
      </nav>

      <div className="palco">
        {!imersivo && (
          <div className="alto">
            <Button className="botao-icone alto-seta" aria-label={`${textos.navegacao.voltar} (Alt + ←)`} isDisabled={!navegacao.podeVoltar} onPress={navegacao.voltar}>
              <ArrowLeft aria-hidden="true" size="1.25em" strokeWidth={1.75} />
            </Button>
            {navegacao.podeAvancar && (
              <Button className="botao-icone alto-seta" aria-label={`${textos.navegacao.avancar} (Alt + →)`} onPress={navegacao.avancar}>
                <ArrowRight aria-hidden="true" size="1.25em" strokeWidth={1.75} />
              </Button>
            )}
            <form className="anotar" onSubmit={(e) => void anotar(e)}>
              <input className="anotar-campo" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={tm.anotar} aria-label={tm.anotarRotulo} autoComplete="off" />
              {texto.trim()
                ? <Button className="botao-icone" type="submit" aria-label={tm.guardar}><span className="astro" aria-hidden="true"><Nanquim desenho="seta" /></span></Button>
                : <Button className="botao-icone" onPress={aoCapturar} aria-label={tm.capturaCompleta}><Mic aria-hidden="true" size="1.2em" strokeWidth={1.75} /></Button>}
            </form>
            <div className="alto-fim">
            {foco.restante != null && (
              <Button className="botao foco-mini" onPress={() => escolher("foco")}>
                <Timer aria-hidden="true" size="1.1em" />
                <span>{(foco.estado.modo === "foco" ? textos.foco.naBarra : textos.foco.naBarraPausa)(formatarRestante(foco.restante))}</span>
              </Button>
            )}
            <Button className="botao-icone" onPress={aoBuscar} aria-label={`${textos.paleta.titulo} (${textos.paleta.atalho})`}><Search aria-hidden="true" size="1.2em" /></Button>
            <AvisoSincronia />
            {baixo}
            </div>
          </div>
        )}
        <main className="conteudo" id="conteudo" ref={conteudo}>
          {imersivo && (
            <Button className="imersivo-menu" onPress={() => setMenuAberto((v) => !v)} aria-label={tm.menu} aria-expanded={menuAberto}>
              <List aria-hidden="true" size="1.2em" />
            </Button>
          )}
          {imersivo && menuAberto && <Button className="imersivo-fundo" aria-label={textos.comum.fechar} onPress={() => setMenuAberto(false)} />}
          {children}
          {!imersivo && (tela || secao !== "inicio") && <Serra de={tela ? "tudo" : alvo} />}
        </main>
      </div>
    </div>
  );
}
