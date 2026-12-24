// A margem da folha e do quadro infinito: caneta, borracha, selecionar, texto, pôr na folha,
// estojo, as três tintas, a IA e o desfazer. Tocar escolhe; tocar de novo abre o balão.
import { Nanquim } from "../app/secoes";
import type { DesenhoNanquim } from "../icones/nanquim";
import { textos } from "../textos/pt-BR";
import { ehEscrita, grupoDe, type Escrita, type FerramentaUI, type GrupoFerramenta, type TintasAMao } from "./ferramentas";
import { BotaoCad, Gota, nomeDaCor, type BalaoAberto, type LadoMargem } from "./Margem";

const t = textos.caderno;
const tm = t.margem;

/** Os balões da folha e do quadro. */
export type QualBalao = "escrita" | "borracha" | "selecionar" | "texto" | "por" | "estojo" | "paginas" | "lugares" | "procurar" | "menu";

export const DESENHO_ESCRITA: Record<Escrita, DesenhoNanquim> = { caneta: "caneta", lapis: "lapis", pincel: "pincel", marcatexto: "marcatexto" };
const A_VISTA: { grupo: GrupoFerramenta; balao: QualBalao; desenho: DesenhoNanquim }[] = [
  { grupo: "escrita", balao: "escrita", desenho: "caneta" },
  { grupo: "borracha", balao: "borracha", desenho: "borracha" },
  { grupo: "selecionar", balao: "selecionar", desenho: "selecionar" },
  { grupo: "texto", balao: "texto", desenho: "texto" },
];

export function MargemCaderno({ lado, estreita, quadro, ferramenta, escrita, aoFerramenta, tintas, cor, aoTinta, balao, aoBalao, aoFecharBalao, estojoEmUso, iaAberta, aoIa, aoDesfazer, aoRefazer, podeDesfazer, podeRefazer }: {
  lado: LadoMargem; estreita: boolean; quadro: boolean;
  ferramenta: FerramentaUI; escrita: Escrita; aoFerramenta: (g: GrupoFerramenta) => void;
  tintas: TintasAMao; cor: string; aoTinta: (c: string) => void;
  balao: BalaoAberto<QualBalao> | null; aoBalao: (q: QualBalao, e: React.MouseEvent<HTMLElement>) => void; aoFecharBalao: () => void;
  /** A régua, a mão fixa ou a trava estão ligadas: o estojo mostra que tem algo em uso. */
  estojoEmUso: DesenhoNanquim | null;
  iaAberta: boolean; aoIa: () => void;
  aoDesfazer: () => void; aoRefazer: () => void; podeDesfazer: boolean; podeRefazer: boolean;
}) {
  const grupo = grupoDe(ferramenta);
  const vertical = lado === "esquerda" || lado === "direita";
  const doEstojo: DesenhoNanquim | null = grupo === "forma" ? "formas" : grupo === "laser" ? "laser" : grupo === "fita" ? "fita" : estojoEmUso;
  return (
    <div className={`cad-margem ${lado}`} role="toolbar" aria-label={tm.titulo} aria-orientation={vertical ? "vertical" : "horizontal"}>
      {A_VISTA.map(({ grupo: g, balao: q, desenho }) => {
        const ativa = grupo === g;
        const qual: Escrita = ehEscrita(ferramenta) ? ferramenta : escrita;
        const nome = g === "escrita" ? t.ferramentas.nomes[qual] : g === "selecionar" ? tm.selecionar : g === "texto" && ferramenta === "nota" ? t.ferramentas.nomes.nota : t.ferramentas.nomes[g === "borracha" ? "borracha" : "texto"];
        return (
          <BotaoCad key={g} desenho={g === "escrita" ? DESENHO_ESCRITA[qual] : g === "texto" && ferramenta === "nota" ? "nota" : desenho} nome={ativa ? tm.deNovo(nome) : nome} ativo={ativa} balao aberto={balao?.qual === q}
            className={g === "escrita" ? "de-tinta" : undefined}
            aoTocar={(e) => { if (ativa) aoBalao(q, e); else { aoFecharBalao(); aoFerramenta(g); } }} />
        );
      })}
      <BotaoCad desenho="mais" nome={quadro ? tm.porQuadro : tm.por} balao aberto={balao?.qual === "por"} aoTocar={(e) => aoBalao("por", e)} />
      <BotaoCad desenho={doEstojo ?? "estojo"} nome={tm.mais} ativo={!!doEstojo} balao aberto={balao?.qual === "estojo"} aoTocar={(e) => aoBalao("estojo", e)} />
      <span className="cad-folga" aria-hidden="true" />
      {estreita
        ? <Gota cor={cor} i={tintas.atual} escolhida nome={tm.tintaAtual(nomeDaCor(cor))} balao aberto={balao?.qual === "escrita"} aoTocar={(e) => aoBalao("escrita", e)} />
        : tintas.cores.map((c, i) => <Gota key={i} cor={i === tintas.atual ? cor : c} i={i} escolhida={i === tintas.atual} aoTocar={() => aoTinta(c)} />)}
      <span className="cad-folga fim" aria-hidden="true" />
      <BotaoCad nome={tm.ia} ativo={iaAberta} aoTocar={aoIa}><Nanquim desenho="conversa" className="cad-ic" /></BotaoCad>
      <BotaoCad desenho="desfazer" nome={`${t.ferramentas.desfazer} (Ctrl + Z)`} desligado={!podeDesfazer} aoTocar={aoDesfazer} />
      {!estreita && <BotaoCad desenho="refazer" nome={`${t.ferramentas.refazer} (Ctrl + Y)`} desligado={!podeRefazer} aoTocar={aoRefazer} />}
    </div>
  );
}
