// O que abre ao lado de cada ferramenta do texto. Um balão por vez; os assuntos maiores têm
// partes, que abrem no mesmo lugar e voltam com uma seta.
import { abrirLink } from "../../app/abrirLink";
import { endereco } from "../Ligacoes";
import { mostrarTodas } from "../fita";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Nanquim } from "../../app/secoes";
import { textos } from "../../textos/pt-BR";
import { Balao, BotaoCad, EscolhasBalao, Fileira, Gota, LinhaBalao, nomeDaCor, Tintas, type BalaoAberto, type LadoMargem } from "../Margem";
import { configDaNorma, eNorma } from "../normas/regras";
import { normasAtuais } from "../normas/atualizar";
import { ESPACOS_LETRAS, nomeDoEspaco } from "./espacoLetras";
import { CONJUNTOS, MARGENS, type ConfigDocumento, type ConjuntoEstilo, type EstiloParagrafo } from "./estilos";
import { criarBusca, TAMANHOS, type Formato } from "./formato";
import { aplicarCaixa, type Caixa } from "./maiusculas";
import { ligarMenuFlutuante, useMenuFlutuanteLigado } from "./menuFlutuante";
import { aplicarEstiloLetra, tirarEstiloLetra, type EstiloProprio } from "./meusEstilos";
import { SeletorFonte } from "./SeletorFonte";

const t = textos.caderno.editor;
const tb = t.baloes;
const tr = textos.rico;

export type QualTexto = "letra" | "soLetra" | "estilos" | "letraMais" | "marca" | "listas" | "por" | "tabela" | "link" | "estojo" | "paragrafo" | "folha" | "procurar";

/** O que só o documento de texto tem: a folha, as margens e as normas. */
export interface OpcoesDocumento {
  config: ConfigDocumento; aoConfig: (c: ConfigDocumento) => void;
  inteiras: boolean;
  /** Ausente no celular, onde o texto corre sem páginas. */
  aoInteiras?: (v: boolean) => void;
  /** Abre a janela de formatar em ABNT ou APA. */
  aoFormatar: () => void;
  /** Escolher uma foto para a IA ler. */
  aoFoto: () => void;
  /** "Gravar o som", que já sabe se está gravando. */
  linhaGravar: (fechar: () => void) => React.ReactNode;
}

const CORES_TEXTO = ["#1f2937", "#6b7280", "#991b1b", "#dc2626", "#c2410c", "#ca8a04", "#15803d", "#0f766e", "#0e7490", "#1d4ed8", "#4338ca", "#7e22ce", "#be185d", "#ffffff"];
const CORES_MARCA = ["#fef08a", "#fde68a", "#bbf7d0", "#a7f3d0", "#bae6fd", "#c7d2fe", "#fbcfe8", "#fed7aa", "#e9d5ff", "#e5e7eb"];
const ENTRELINHAS = ["", "1", "1.15", "1.5", "2", "2.5", "3"];
const A_VISTA: EstiloParagrafo[] = ["titulo", "h1", "h2", "p", "citacao"];
const RESTO = (Object.keys(t.estilos) as EstiloParagrafo[]).filter((k) => !A_VISTA.includes(k));
/** De onde cada parte veio (a seta volta para lá). */
const PAI: Partial<Record<QualTexto, QualTexto>> = { estilos: "letra", letraMais: "letra", tabela: "por", link: "por", paragrafo: "estojo", folha: "estojo", procurar: "estojo" };

/** Tocar nos botões não tira o cursor do texto (os campos e as listas, sim). */
export const segurarCursor = (ev: React.MouseEvent) => { if (!(ev.target as HTMLElement).closest("select, input, .fita-fonte")) ev.preventDefault(); };

/** Liga e desliga: negrito, itálico, sublinhado, tachado, x²... */
function Jeitos({ itens }: { itens: { nome: string; ativo: boolean; amostra: ReactNode; acao: () => void }[] }) {
  return <div className="cad-fileira jeitos">{itens.map((i) => <button key={i.nome} type="button" aria-label={i.nome} title={i.nome} aria-pressed={i.ativo} onClick={i.acao}>{i.amostra}</button>)}</div>;
}
/** Uma escolha entre várias, com o nome ao lado. */
function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return <label className="cad-campo"><span>{rotulo}</span>{children}</label>;
}

export function BaloesTexto({ f, aberto, lado, doc, evitar, aoTrocar, aoFechar }: {
  evitar?: () => { left: number; right: number; top: number; bottom: number } | null;
  f: Formato; aberto: BalaoAberto<QualTexto>; lado: LadoMargem; doc?: OpcoesDocumento;
  aoTrocar: (q: QualTexto) => void; aoFechar: () => void;
}) {
  const { e, c } = f, { qual } = aberto;
  // Aberta direto da barrinha do trecho, a parte não tem para onde voltar.
  const direto = useRef(qual);
  useEffect(() => { direto.current = aberto.qual; }, [aberto.de]); // eslint-disable-line react-hooks/exhaustive-deps
  const inicio = direto.current;
  const pai = inicio === qual ? undefined : PAI[qual] === "letra" && inicio === "soLetra" ? "soLetra" : PAI[qual];
  const feito = (fn: () => void) => () => { aoFechar(); fn(); };
  const cabeca = (nome: string) => pai
    ? <div className="cad-parte"><BotaoCad desenho="voltar" nome={textos.comum.voltar} aoTocar={() => aoTrocar(pai)} /><h2>{nome}</h2></div>
    : <h2>{nome}</h2>;
  const estilo = (v: EstiloParagrafo) => (
    <button key={v} type="button" className="cad-estilo" data-estilo={v} aria-pressed={!f.meuAtual && e.estilo === v} onClick={() => f.estilos.pronto(v)}>{t.estilos[v]}</button>
  );
  const meu = (m: EstiloProprio) => <button key={m.id} type="button" className="cad-estilo" aria-pressed={f.meuAtual?.id === m.id} onClick={() => f.estilos.meu(m)}>{m.nome}</button>;
  // A letra, sem os estilos: é também o que abre pela barrinha do trecho escolhido.
  const letra = () => (
    <>
      <SeletorFonte atual={e.fonte} aoEscolher={(css) => (css ? c().setFontFamily(css).run() : c().unsetFontFamily().run())} />
      <div className="cad-tamanho">
        <BotaoCad desenho="menos" nome={t.diminuir} aoTocar={() => f.mudarTamanho(-1)} />
        <select className="fita-select" aria-label={t.tamanho} value={f.tamanhoAtual ? String(f.tamanhoAtual) : ""} onChange={(ev) => f.porTamanho(Number(ev.target.value))}>
          <option value="">{tb.tamanhoDoEstilo}</option>
          {(f.tamanhoAtual && !TAMANHOS.includes(f.tamanhoAtual) ? [...TAMANHOS, f.tamanhoAtual].sort((a, b) => a - b) : TAMANHOS).map((n) => <option key={n} value={n}>{tb.pontos(n)}</option>)}
        </select>
        <BotaoCad desenho="mais" nome={t.aumentar} aoTocar={() => f.mudarTamanho(1)} />
      </div>
      <Jeitos itens={[
        { nome: `${tr.negrito} (Ctrl + B)`, ativo: e.b, amostra: <Nanquim desenho="negrito" className="cad-ic" />, acao: () => c().toggleBold().run() },
        { nome: `${tr.italico} (Ctrl + I)`, ativo: e.i, amostra: <Nanquim desenho="italico" className="cad-ic" />, acao: () => c().toggleItalic().run() },
        { nome: `${tr.sublinhado} (Ctrl + U)`, ativo: e.u, amostra: <Nanquim desenho="sublinhado" className="cad-ic" />, acao: () => c().toggleUnderline().run() },
        { nome: t.tachado, ativo: e.s, amostra: <Nanquim desenho="tachado" className="cad-ic" />, acao: () => c().toggleStrike().run() },
      ]} />
      <h2>{tb.cor}</h2>
      <Tintas cor={e.cor || "#1f2937"} guardadas={CORES_TEXTO} aoCor={(k) => c().setColor(k).run()} aoPrevia={() => {}} />
      <div className="cad-lista">
        {e.cor && <LinhaBalao desenho="gota" nome={t.corPadrao} aoTocar={() => c().unsetColor().run()} />}
        {inicio === "soLetra" && <LinhaBalao desenho="estilo" nome={t.estilo} ajuda={tb.estiloAjuda} aoTocar={() => aoTrocar("estilos")} />}
        <LinhaBalao desenho="ajustes" nome={tb.maisLetra} ajuda={tb.maisLetraAjuda} aoTocar={() => aoTrocar("letraMais")} />
      </div>
    </>
  );
  const partes: Record<QualTexto, { nome: string; corpo: () => ReactNode }> = {
    letra: { nome: tb.letra, corpo: () => (
      <>
        <h2>{tb.estilo}</h2>
        <div className="cad-estilos" role="group" aria-label={t.estilo}>
          {A_VISTA.map(estilo)}
          {!f.meuAtual && !A_VISTA.includes(e.estilo) && estilo(e.estilo)}
          {f.meus.map(meu)}
        </div>
        <div className="cad-lista"><LinhaBalao desenho="estilo" nome={tb.maisEstilos} ajuda={tb.maisEstilosAjuda} aoTocar={() => aoTrocar("estilos")} /></div>
        <h2>{tb.letra}</h2>
        {letra()}
      </>
    ) },
    soLetra: { nome: tb.letra, corpo: letra },
    estilos: { nome: inicio === "soLetra" ? t.estilo : tb.maisEstilos, corpo: () => (
      <>
        <div className="cad-estilos" role="group" aria-label={t.estilo}>{(inicio === "soLetra" ? [...A_VISTA, ...RESTO] : RESTO).map(estilo)}
          {inicio === "soLetra" && f.meus.map(meu)}</div>
        <div className="cad-lista">
          <LinhaBalao desenho="mais" nome={t.meus.criar} aoTocar={feito(f.estilos.criar)} />
          {f.meuAtual && <LinhaBalao desenho="refazer" nome={t.meus.atualizar(f.meuAtual.nome)} aoTocar={feito(f.estilos.atualizar)} />}
          <LinhaBalao desenho="listas" nome={t.meus.gerenciar} aoTocar={feito(f.estilos.gerenciar)} />
        </div>
      </>
    ) },
    letraMais: { nome: tb.maisLetra, corpo: () => (
      <>
        <Jeitos itens={[
          { nome: t.sobrescrito, ativo: e.sobre, amostra: <>x<sup>2</sup></>, acao: () => c().toggleSuperscript().run() },
          { nome: t.subscrito, ativo: e.sub, amostra: <>x<sub>2</sub></>, acao: () => c().toggleSubscript().run() },
          { nome: t.caixa.versalete, ativo: e.versalete, amostra: <span style={{ fontVariant: "small-caps" }}>Abc</span>, acao: () => c().toggleMark("versalete").run() },
        ]} />
        <Campo rotulo={t.espacoLetras}>
          <select className="fita-select" value={String(e.espaco)} onChange={(ev) => { const pt = Number(ev.target.value); if (pt) c().setLetterSpacing(`${pt}pt`).run(); else c().unsetLetterSpacing().run(); }}>
            {[...new Set([0, ...ESPACOS_LETRAS, e.espaco])].sort((a, b) => a - b).map((n) => <option key={n} value={String(n)}>{n ? nomeDoEspaco(n) : t.espacoNormal}</option>)}
          </select>
        </Campo>
        <h2>{tb.caixa}</h2>
        <div className="cad-lista">
          {(["frase", "minusculas", "maiusculas", "iniciais", "inverter"] as Caixa[]).map((k) => <LinhaBalao key={k} nome={t.caixa[k]} desligado={e.vazia} aoTocar={() => aplicarCaixa(f.editor, k)} />)}
        </div>
        {e.vazia && <p className="cad-ajuda">{tb.escolhaTrecho}</p>}
        <h2>{t.meus.letras}</h2>
        <div className="cad-lista">
          {f.letras.map((m) => (
            <button key={m.id} type="button" className={e.letra === m.id ? "cad-linha ligada" : "cad-linha"} aria-pressed={e.letra === m.id} onClick={() => (e.letra === m.id ? tirarEstiloLetra(f.editor) : aplicarEstiloLetra(f.editor, m))}>
              <span className="doc-conteudo fita-letra-amostra"><span data-meu-estilo-letra={m.id}>{m.nome}</span></span>
            </button>
          ))}
          <LinhaBalao desenho="mais" nome={t.meus.criarLetra} aoTocar={feito(f.estilos.criarLetra)} />
          <LinhaBalao desenho="listas" nome={t.meus.gerenciar} aoTocar={feito(f.estilos.gerenciar)} />
        </div>
      </>
    ) },
    marca: { nome: t.marcaTexto, corpo: () => (
      <>
        <div className="cad-tintas" role="group" aria-label={t.marcaTexto}>
          {CORES_MARCA.map((k, i) => <Gota key={k} cor={k} i={i} escolhida={e.marca.toLowerCase() === k} nome={nomeDaCor(k)} aoTocar={() => { f.marcar(k); if (!e.vazia) aoFechar(); }} />)}
        </div>
        <div className="cad-lista"><LinhaBalao desenho="borracha" nome={t.semMarca} desligado={!e.marcado} aoTocar={feito(() => c().unsetHighlight().run())} /></div>
        {e.vazia && !e.marcado && <p className="cad-ajuda">{tb.marcaAjuda}</p>}
      </>
    ) },
    listas: { nome: tb.listas, corpo: () => (
      <div className="cad-lista">
        <LinhaBalao desenho="listas" nome={tb.comPontos} ligado={e.lista} aoTocar={() => c().toggleBulletList().run()} />
        <LinhaBalao desenho="numerada" nome={tb.numerada} ligado={e.numerada} aoTocar={() => c().toggleOrderedList().run()} />
        <LinhaBalao desenho="tarefas" nome={t.tarefas} ligado={e.tarefas} aoTocar={() => c().toggleTaskList().run()} />
      </div>
    ) },
    por: { nome: tb.por, corpo: () => (
      <div className="cad-lista">
        {e.tabela && <LinhaBalao desenho="tabela" nome={tb.mexerTabela} ajuda={tb.mexerTabelaAjuda} aoTocar={() => aoTrocar("tabela")} />}
        {doc?.linhaGravar(feito(() => {}))}
        {doc && <LinhaBalao desenho="foto" nome={textos.caderno.foto.menu} ajuda={textos.caderno.foto.menuAjuda} aoTocar={feito(doc.aoFoto)} />}
        <LinhaBalao desenho="imagem" nome={t.imagem} aoTocar={feito(f.escolherImagem)} />
        {!e.tabela && <LinhaBalao desenho="tabela" nome={t.tabela.titulo} aoTocar={feito(() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())} />}
        <LinhaBalao desenho="link" nome={t.link} aoTocar={() => aoTrocar("link")} />
        <LinhaBalao desenho="citar" nome={tb.referencia} ajuda={tb.referenciaAjuda} aoTocar={feito(f.abrirReferencia)} />
        <LinhaBalao desenho="partes" nome={t.sumario.botao} ajuda={tb.sumarioAjuda} aoTocar={feito(f.sumario)} />
        <LinhaBalao desenho="recolher" nome={t.recolhivel} aoTocar={feito(() => c().setDetails().run())} />
        <LinhaBalao desenho="linha" nome={t.linha} aoTocar={feito(() => c().setHorizontalRule().run())} />
        {doc && <LinhaBalao desenho="quebra" nome={tb.paginaNova} aoTocar={feito(() => c().quebraDePagina().run())} />}
        <LinhaBalao desenho="agenda" nome={t.data} aoTocar={feito(f.data)} />
      </div>
    ) },
    tabela: { nome: tb.mexerTabela, corpo: () => (
      <div className="cad-lista">
        <LinhaBalao nome={t.tabela.linhaAntes} aoTocar={() => c().addRowBefore().run()} />
        <LinhaBalao nome={t.tabela.linhaDepois} aoTocar={() => c().addRowAfter().run()} />
        <LinhaBalao nome={t.tabela.colunaAntes} aoTocar={() => c().addColumnBefore().run()} />
        <LinhaBalao nome={t.tabela.colunaDepois} aoTocar={() => c().addColumnAfter().run()} />
        <LinhaBalao nome={t.tabela.cabecalho} aoTocar={() => c().toggleHeaderRow().run()} />
        <LinhaBalao nome={t.tabela.juntar} aoTocar={() => c().mergeOrSplit().run()} />
        <LinhaBalao nome={t.tabela.tirarLinha} aoTocar={() => c().deleteRow().run()} />
        <LinhaBalao nome={t.tabela.tirarColuna} aoTocar={() => c().deleteColumn().run()} />
        <LinhaBalao desenho="lixeira" nome={t.tabela.apagar} aoTocar={feito(() => c().deleteTable().run())} />
      </div>
    ) },
    link: { nome: t.link, corpo: () => <BalaoLink f={f} aoFechar={aoFechar} /> },
    estojo: { nome: tb.estojo, corpo: () => (
      <div className="cad-lista">
        {doc && <LinhaBalao desenho="papel" nome={textos.caderno.formatar.botao} aoTocar={feito(doc.aoFormatar)} />}
        <LinhaBalao desenho="aesquerda" nome={tb.paragrafo} ajuda={tb.paragrafoAjuda} aoTocar={() => aoTrocar("paragrafo")} />
        {doc && <LinhaBalao desenho="inteira" nome={tb.folha} ajuda={tb.folhaAjuda} aoTocar={() => aoTrocar("folha")} />}
        <LinhaBalao desenho="lupa" nome={tb.procurar} aoTocar={() => aoTrocar("procurar")} />
        <LinhaBalao desenho="fita" nome={textos.caderno.fita.nome} ajuda={e.vazia ? textos.caderno.fita.ajudaTextoVazio : textos.caderno.fita.ajudaTexto} ligado={e.coberto} desligado={e.vazia && !e.coberto} aoTocar={feito(f.alternarCoberto)} />
        {e.temCobertos && (
          <div className="cad-pares">
            <button type="button" onClick={() => mostrarTodas(false, [])}>{textos.caderno.fita.cobrirTudo}</button>
            <button type="button" onClick={() => mostrarTodas(true, [])}>{textos.caderno.fita.mostrarTudo}</button>
          </div>
        )}
        <LinhaBalao desenho="borracha" nome={tb.limpar} ajuda={tb.limparAjuda} aoTocar={feito(f.limpar)} />
        <LinhaBarrinha />
      </div>
    ) },
    paragrafo: { nome: tb.paragrafo, corpo: () => (
      <>
        <EscolhasBalao rotulo={tb.paragrafo} valor={f.alinhar} aoMudar={(v) => c().setTextAlign(v).run()} opcoes={[
          { valor: "left", nome: tb.alinhar.left, desenho: "aesquerda" }, { valor: "center", nome: tb.alinhar.center, desenho: "aocentro" },
          { valor: "right", nome: tb.alinhar.right, desenho: "adireita" }, { valor: "justify", nome: tb.alinhar.justify, desenho: "justificar" },
        ]} />
        <h2>{tb.entrelinha}</h2>
        <Fileira rotulo={t.entrelinha} valor={e.entrelinha} aoMudar={(v) => f.paragrafo({ entrelinha: v || null })} opcoes={ENTRELINHAS.map((n) => ({ valor: n, nome: n ? n.replace(".", ",") : tb.doEstilo }))} />
        <h2>{tb.recuo}</h2>
        <div className="cad-lista">
          <LinhaBalao desenho="dentro" nome={t.recuoMais} desligado={e.recuo >= 8} aoTocar={() => f.paragrafo({ recuo: Math.min(8, e.recuo + 1) })} />
          <LinhaBalao desenho="fora" nome={t.recuoMenos} desligado={!e.recuo} aoTocar={() => f.paragrafo({ recuo: Math.max(0, e.recuo - 1) })} />
        </div>
        <h2>{t.capitular.titulo}</h2>
        <Fileira rotulo={t.capitular.titulo} valor={e.capitular || 0} aoMudar={(n) => f.paragrafo({ capitular: n || null })} opcoes={[0, 2, 3, 4].map((n) => ({ valor: n, nome: n ? tb.linhas(n) : tb.sem, dito: n ? t.capitular.linhas(n) : t.capitular.sem }))} />
      </>
    ) },
    folha: { nome: tb.folha, corpo: () => doc && <BalaoFolha doc={doc} aoFormatar={feito(doc.aoFormatar)} /> },
    procurar: { nome: tb.procurar, corpo: () => <BalaoProcurar f={f} /> },
  };
  const parte = partes[qual];
  const tela = document.querySelector<HTMLElement>(".caderno-tela, .documento-tela");
  if (!tela) return null;
  // Na folha do caderno, o toque no balão não pode chegar no desenho.
  return createPortal(
    <div className="cad-baloes-texto" onMouseDown={segurarCursor} onPointerDown={(ev) => ev.stopPropagation()}>
      <Balao aberto={aberto} lado={lado} rotulo={parte.nome} className={`de-texto q-${qual}`} evitar={evitar} aoFechar={aoFechar}>
        {qual !== "letra" && cabeca(parte.nome)}
        {parte.corpo()}
      </Balao>
    </div>, tela);
}

function LinhaBarrinha() {
  const ligada = useMenuFlutuanteLigado();
  return <LinhaBalao desenho="negrito" nome={tb.barrinha} ajuda={ligada ? undefined : tb.barrinhaAjuda} ligado={ligada} aoTocar={() => ligarMenuFlutuante(!ligada)} />;
}

function BalaoLink({ f, aoFechar }: { f: Formato; aoFechar: () => void }) {
  const [end, setEnd] = useState(f.linkAtual);
  const tinha = useRef(!!end);
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); aoFechar(); f.porLink(end); }}>
      <div className="cad-nome"><input className="entrada-texto" type="text" inputMode="url" autoCapitalize="none" data-foco="" value={end} onChange={(ev) => setEnd(ev.target.value)} placeholder="https://" aria-label={t.linkEndereco} />
        <button type="submit" className="botao principal" disabled={!end.trim()}>{tb.porLink}</button></div>
      {f.e.vazia && !tinha.current && <p className="cad-ajuda">{tb.escolhaTrecho}</p>}
      {tinha.current && <div className="cad-lista">{endereco(end) && <LinhaBalao desenho="link" nome={t.linkAbrir} aoTocar={() => { aoFechar(); abrirLink(endereco(end)!); }} />}<LinhaBalao desenho="lixeira" nome={t.linkTirar} aoTocar={() => { aoFechar(); f.porLink(""); }} /></div>}
    </form>
  );
}

function BalaoFolha({ doc: { config, aoConfig, inteiras, aoInteiras }, aoFormatar }: { doc: OpcoesDocumento; aoFormatar: () => void }) {
  return (
    <>
      <div className="cad-lista"><LinhaBalao desenho="papel" nome={textos.caderno.formatar.botao} aoTocar={aoFormatar} /></div>
      <Campo rotulo={t.pagina.conjunto}>
        <select className="fita-select" value={config.conjunto} onChange={(ev) => {
          const conjunto = ev.target.value as ConjuntoEstilo;
          if (eNorma(conjunto)) aoConfig(configDaNorma(conjunto, normasAtuais().normas[conjunto], config));
          else aoConfig({ ...config, conjunto, regras: undefined, numeroDesde: undefined, margens: CONJUNTOS[conjunto].margens });
        }}>
          {(Object.keys(CONJUNTOS) as ConjuntoEstilo[]).map((k) => <option key={k} value={k}>{t.pagina.conjuntos[k]}</option>)}
        </select>
      </Campo>
      <Campo rotulo={t.pagina.tamanho}>
        <select className="fita-select" value={config.tamanho} onChange={(ev) => aoConfig({ ...config, tamanho: ev.target.value as ConfigDocumento["tamanho"] })}>
          <option value="a4">A4</option><option value="a5">A5</option><option value="carta">{t.pagina.carta}</option>
        </select>
      </Campo>
      <Campo rotulo={t.pagina.margens}>
        <select className="fita-select" value={(Object.keys(MARGENS) as (keyof typeof MARGENS)[]).find((k) => JSON.stringify(MARGENS[k]) === JSON.stringify(config.margens)) ?? "propria"}
          onChange={(ev) => { const k = ev.target.value as keyof typeof MARGENS; if (MARGENS[k]) aoConfig({ ...config, margens: MARGENS[k] }); }}>
          {(Object.keys(MARGENS) as (keyof typeof MARGENS)[]).map((k) => <option key={k} value={k}>{t.pagina.margensNomes[k]}</option>)}
          <option value="propria" disabled>{t.pagina.margensPropria}</option>
        </select>
      </Campo>
      <Campo rotulo={t.pagina.numero}>
        <select className="fita-select" value={config.numero} onChange={(ev) => aoConfig({ ...config, numero: ev.target.value as ConfigDocumento["numero"] })}>
          {(["nenhum", "baixo-direita", "baixo-centro", "cima-direita"] as const).map((k) => <option key={k} value={k}>{t.pagina.numeros[k]}</option>)}
        </select>
      </Campo>
      <Campo rotulo={t.pagina.cabecalho}><input className="entrada-texto" value={config.cabecalho} maxLength={200} onChange={(ev) => aoConfig({ ...config, cabecalho: ev.target.value })} placeholder={t.pagina.cabecalhoExemplo} /></Campo>
      <Campo rotulo={t.pagina.rodape}><input className="entrada-texto" value={config.rodape} maxLength={200} onChange={(ev) => aoConfig({ ...config, rodape: ev.target.value })} /></Campo>
      {aoInteiras && <div className="cad-lista"><LinhaBalao desenho="duas" nome={t.pagina.inteiras} ajuda={tb.inteirasAjuda} ligado={inteiras} aoTocar={() => aoInteiras(!inteiras)} /></div>}
    </>
  );
}

function BalaoProcurar({ f }: { f: Formato }) {
  const [busca, setBusca] = useState(""), [troca, setTroca] = useState(""), [achados, setAchados] = useState("");
  const b = criarBusca(f.editor, busca, troca);
  return (
    <form className="cad-procurar" onSubmit={(ev) => { ev.preventDefault(); setAchados(b.proximo()); }}>
      <Campo rotulo={t.revisar.localizar}><input className="entrada-texto" data-foco="" autoCapitalize="none" value={busca} onChange={(ev) => { setBusca(ev.target.value); setAchados(""); }} /></Campo>
      <Campo rotulo={tb.trocarPor}><input className="entrada-texto" autoCapitalize="none" value={troca} onChange={(ev) => setTroca(ev.target.value)} /></Campo>
      <div className="cad-procurar-acoes">
        <button type="submit" className="botao principal" disabled={!busca}>{t.revisar.proximo}</button>
        <button type="button" className="botao" disabled={!busca} onClick={() => setAchados(b.substituir())}>{tb.trocar}</button>
        <button type="button" className="botao" disabled={!busca} onClick={() => setAchados(b.substituirTudo())}>{tb.trocarTudo}</button>
      </div>
      <p className="cad-ajuda" role="status">{achados || t.revisar.contagem(f.e.palavras, f.e.caracteres)}</p>
    </form>
  );
}
