import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { api } from "../api";
import { avisarMudanca } from "../dados";
import { usePreferencias } from "../estado";
import { formatarRestante, useFoco } from "../foco/Foco";
import { ArrowLeft, ArrowRight, List, Mic, Moon, MoreHorizontal, Search, Timer } from "../icones";
import { SECOES_JUNTAS } from "../preferencias";
import { AvisoSincronia } from "../sincronia/AvisoSincronia";
import { textos } from "../textos/pt-BR";
import { useImersivo } from "./Imersivo";
import { Marca } from "./Marca";
import { useRecado } from "./Recado";
import { Astro, ICONES, type Secao } from "./secoes";

export { ICONES, type Secao };

const tm = textos.moldura;

/** Telas que não são um espaço: a lista de todos os espaços ("Mais") e o céu em 3D. */
export type TelaExtra = "mais" | "ceu";
/** Um lugar por onde a pessoa passou (seção e, se for o caso, o projeto aberto ou uma tela extra). */
export type Lugar = { secao: Secao; projeto: string | null; tela?: TelaExtra };

interface Props {
  secao: Secao;
  /** "mais" ou "ceu" quando a tela aberta é uma delas. */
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
 * A casca do app (desde a 0.56.0): a trilha de planetas de um lado (embaixo em tela estreita),
 * a faixa do alto com o campo de anotar, e a tela. "Hoje" vem sempre primeiro e "Mais" por último;
 * no meio ficam os espaços que a pessoa pôs na barra.
 */
export function Moldura({ secao, tela, aoEscolherSecao, aoMais, aoCapturar, aoBuscar, navegacao, children }: Props) {
  const { prefs, mudar } = usePreferencias();
  const foco = useFoco();
  const recado = useRecado();
  const { imersivo } = useImersivo();
  const [menuAberto, setMenuAberto] = useState(false);
  const [texto, setTexto] = useState("");

  const naBarra: Secao[] = ["inicio", ...prefs.barra.filter((s) => !prefs.menu.ocultos.includes(s) && !SECOES_JUNTAS[s])];
  // Onde a pessoa está, para marcar na trilha: um lugar da barra ou, fora dela, "Mais".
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
    <Button className={prefs.baixoEstimulo ? "botao-icone ativo" : "botao-icone"} aria-pressed={prefs.baixoEstimulo} aria-label={tm.baixoEstimulo}
      onPress={() => mudar({ baixoEstimulo: !prefs.baixoEstimulo })}>
      <Moon aria-hidden="true" size="1.2em" />
    </Button>
  );

  return (
    <div className={`moldura${imersivo ? " imersivo" : ""}${imersivo && menuAberto ? " menu-aberto" : ""}`}>
      <nav className="trilha" aria-label={tm.lugares}>
        <span className="trilha-marca" aria-hidden="true"><Marca /></span>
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
            <Astro icone={MoreHorizontal} />
            <span className="lugar-nome">{tm.mais}</span>
          </Button>
        </span>
      </nav>

      <div className="palco">
        {!imersivo && (
          <div className="alto">
            <Button className="botao-icone alto-seta" aria-label={`${textos.navegacao.voltar} (Alt + ←)`} isDisabled={!navegacao.podeVoltar} onPress={navegacao.voltar}>
              <ArrowLeft aria-hidden="true" size="1.3em" />
            </Button>
            <Button className="botao-icone alto-seta avancar" aria-label={`${textos.navegacao.avancar} (Alt + →)`} isDisabled={!navegacao.podeAvancar} onPress={navegacao.avancar}>
              <ArrowRight aria-hidden="true" size="1.3em" />
            </Button>
            <form className={texto.trim() ? "anotar" : "anotar vazio"} onSubmit={(e) => void anotar(e)}>
              <input className="anotar-campo" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={tm.anotar} aria-label={tm.anotarRotulo} autoComplete="off" />
              <Button className="botao-icone" onPress={aoCapturar} aria-label={tm.capturaCompleta}><Mic aria-hidden="true" size="1.15em" /></Button>
              <Button className="botao principal anotar-guardar" type="submit">{tm.guardar}</Button>
            </form>
            {foco.restante != null && (
              <Button className="botao foco-mini" onPress={() => escolher("foco")}>
                <Timer aria-hidden="true" size="1.1em" />
                <span>{(foco.estado.modo === "foco" ? textos.foco.naBarra : textos.foco.naBarraPausa)(formatarRestante(foco.restante))}</span>
              </Button>
            )}
            <Button className="botao-icone" onPress={aoBuscar} aria-label={`${textos.paleta.titulo} (${textos.paleta.atalho})`}><Search aria-hidden="true" size="1.2em" /></Button>
            {baixo}
            <AvisoSincronia />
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
        </main>
      </div>
    </div>
  );
}
