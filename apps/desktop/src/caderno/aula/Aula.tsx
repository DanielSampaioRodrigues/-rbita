// A gravação da aula na tela: a faixa logo abaixo do alto (gravando ou ouvindo), a lista das
// gravações do caderno e o painel com os momentos marcados e o que foi dito. Serve a folha,
// o quadro infinito e o documento de texto.
import { useCallback, useEffect, useState } from "react";
import { Button, Input, Label, TextField } from "react-aria-components";
import { api, noApp } from "../../api";
import { useRecado } from "../../app/Recado";
import { Nanquim } from "../../app/secoes";
import { Confirmar, Janela } from "../../componentes/Janela";
import { useMudancas } from "../../dados";
import { entregarArquivo, nomeDeArquivo, PrecisaDeToque } from "../../exportar/entregar";
import type { DesenhoNanquim } from "../../icones/nanquim";
import { textos } from "../../textos/pt-BR";
import { achadoDe, achadoVisto, ouvirAchado } from "../achar";
import { gravarPref, lerPref } from "../ferramentas";
import { LinhaBalao } from "../Margem";
import { chaveAulas, chaveFalas, duracao, falasEmHtml, lerAulas, posDe, relogio, tamanho, type Aula, type MarcaAula, type TextoAula } from "./aulas";
import { cadernoAberto, comecarAula, ErroMic, esquecerGuardada, gravadorAgora, largarAula, marcarAula, mudarAulas, pararAula, pausarAula, seguirAula, useAulaGuardada, useGravador } from "./gravador";
import { TempoGravando } from "./TempoGravando";
import { lerTexto, pararDePassar, passarParaTexto, somEmArquivo, usePassando } from "./som";
import { abrirAula, alternarTocar, fecharAula, irPara, ligarToque, mudarVelocidade, pular, tocadorAgora, useDoTocador, useTocador, VELOCIDADES } from "./tocador";

const t = textos.caderno.aula;
const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));
const quanto = (ms: number) => t.quanto(Math.round(ms / 60_000));
const megas = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0).replace(".", ",")} MB`);
const deTablet = () => typeof navigator !== "undefined" && navigator.maxTouchPoints > 1 && !noApp;

/** Um botão da faixa: desenho e palavra (em tela estreita, só o desenho). */
function BotaoFaixa({ desenho, nome, soDesenho, ligado, forte, desligado, aoTocar }: { desenho?: DesenhoNanquim; nome: string; soDesenho?: boolean; ligado?: boolean; forte?: boolean; desligado?: boolean; aoTocar: () => void }) {
  return (
    <button type="button" className={`aula-b${forte ? " forte" : ""}${soDesenho ? " so-desenho" : ""}`} aria-pressed={ligado} aria-label={nome} title={soDesenho ? nome : undefined} disabled={desligado}
      onMouseDown={(e) => e.preventDefault()} onClick={aoTocar}>
      {desenho && <Nanquim desenho={desenho} className="cad-ic" />}{!soDesenho && <span>{nome}</span>}
    </button>
  );
}

function FaixaGravando({ aoErro, aoVazia }: { aoErro: (e: unknown) => void; aoVazia: () => void }) {
  const g = useGravador();
  const [marcada, setMarcada] = useState<MarcaAula["tipo"] | null>(null);
  useEffect(() => { if (!marcada) return; const id = setTimeout(() => setMarcada(null), 2600); return () => clearTimeout(id); }, [marcada]);
  if (!g) return null;
  const marcar = (tipo: MarcaAula["tipo"]) => { void marcarAula(tipo); setMarcada(tipo); };
  const parar = () => void pararAula().then((a) => { if (!a && !gravadorAgora()) aoVazia(); });
  const gravando = g.fase === "gravando", ocupado = g.fase === "pedindo" || g.fase === "guardando";
  const aviso = g.falha ? t.falha(g.falha) : g.fase === "pedindo" ? t.pedindo : g.fase === "guardando" ? t.guardando : g.fase === "parou" ? t.parou : g.baixo ? t.baixo : marcada ? t.marcado[marcada] : null;
  return (
    <div className="aula-faixa" role="group" aria-label={t.faixa}>
      <span className={gravando ? "aula-estado agora" : "aula-estado"}><i aria-hidden="true" /><b>{g.fase === "pausada" ? t.pausada : t.gravando}</b> <TempoGravando /></span>
      <span className="aula-aviso" role="status">{aviso}</span>
      <span className="aula-botoes">
        {gravando && <><BotaoFaixa desenho="estrela" nome={t.importante} aoTocar={() => marcar("importante")} /><BotaoFaixa desenho="pergunta" nome={t.duvida} aoTocar={() => marcar("duvida")} /></>}
        {gravando && <BotaoFaixa desenho="pausar" nome={t.pausar} aoTocar={() => void pausarAula()} />}
        {(g.fase === "pausada" || (g.fase === "parou" && !g.falha)) && <BotaoFaixa desenho="microfone" nome={t.seguir} aoTocar={() => void seguirAula().catch(aoErro)} />}
        {g.falha && g.fase === "parou" && <BotaoFaixa nome={t.largar} aoTocar={() => void largarAula()} />}
        <BotaoFaixa desenho="parar" nome={g.falha && g.fase === "parou" ? t.tentar : t.parar} forte desligado={ocupado} aoTocar={parar} />
      </span>
    </div>
  );
}

function FaixaOuvindo({ documento, textoAberto, aoTexto }: { documento: boolean; textoAberto: boolean; aoTexto: () => void }) {
  const e = useTocador();
  // A dica fica até a pessoa usar uma vez; depois, só quando abrir outra gravação ela some.
  const [comDica] = useState(() => lerPref("aula-toque-usado") !== "1");
  if (!e) return null;
  const v = `${String(e.velocidade).replace(".", ",")}×`;
  const proxima = VELOCIDADES[(VELOCIDADES.indexOf(e.velocidade) + 1) % VELOCIDADES.length];
  return (
    <div className="aula-faixa ouvindo" role="group" aria-label={e.aula.nome}>
      <button type="button" className="cad-b aula-tocar" aria-label={e.tocando ? t.parado : t.tocar} title={e.tocando ? t.parado : t.tocar} onMouseDown={(x) => x.preventDefault()} onClick={alternarTocar}>
        <Nanquim desenho={e.tocando ? "pausar" : "tocar"} className="cad-ic" />
      </button>
      <button type="button" className="cad-b" aria-label={t.voltar10} title={t.voltar10} onMouseDown={(x) => x.preventDefault()} onClick={() => pular(-10_000)}><Nanquim desenho="volta" className="cad-ic" /></button>
      <span className="aula-tempo">{relogio(e.pos)}</span>
      <span className="aula-linha" style={{ "--aula-ja": `${e.total ? (e.pos / e.total) * 100 : 0}%` } as React.CSSProperties}>
        <span className="aula-marcas" aria-hidden="true">
          {e.aula.marcas.map((m) => { const p = posDe(e.aula, m.em); return p === null ? null : <i key={m.em} className={m.tipo} style={{ left: `${(p / Math.max(1, e.total)) * 100}%` }} />; })}
        </span>
        <input type="range" min={0} max={e.total} step={1000} value={Math.min(e.pos, e.total)} aria-label={t.ponto} aria-valuetext={relogio(e.pos)} onChange={(x) => void irPara(Number(x.target.value))} />
      </span>
      <span className="aula-tempo fim">{relogio(e.total)}</span>
      <span className="aula-botoes">
        <button type="button" className="aula-b" aria-label={t.velocidade(v)} title={t.velocidade(v)} onMouseDown={(x) => x.preventDefault()} onClick={() => mudarVelocidade(proxima)}><span className="aula-veloz">{v}</span></button>
        <BotaoFaixa desenho="dedo" nome={documento ? t.tocarNoTexto : t.tocarNaEscrita} ligado={e.toque} aoTocar={() => ligarToque(!e.toque)} />
        <BotaoFaixa desenho="falas" nome={t.texto} ligado={textoAberto} aoTocar={aoTexto} />
        <button type="button" className="cad-b" aria-label={t.sair} title={t.sair} onMouseDown={(x) => x.preventDefault()} onClick={fecharAula}><Nanquim desenho="fechar" className="cad-ic" /></button>
      </span>
      <span className="aula-aviso" role="status">{e.erro ? t.naoToca : e.toque && comDica ? t.dicaToque : null}</span>
    </div>
  );
}

/** Os momentos marcados e o que foi dito. Tocar em qualquer linha leva àquele ponto. */
function PainelTexto({ porHtml, onde, aoFechar }: { porHtml?: (html: string) => void; onde: "texto" | "caderno" | "quadro"; aoFechar: () => void }) {
  const e = useTocador();
  const recado = useRecado();
  const passando = usePassando();
  const [texto, setTexto] = useState<TextoAula>({ prontos: [], falas: [] });
  const [voz, setVoz] = useState<boolean | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const id = e?.aula.id ?? "", meu = passando?.aulaId === id;
  const mudancas = useMudancas();
  useEffect(() => { let vivo = true; if (id) void lerTexto(id).then((x) => { if (vivo) setTexto(x); }, () => {}); return () => { vivo = false; }; }, [id, mudancas, meu]);
  useEffect(() => { void api.ditadoEstado().then((d) => setVoz(!!d.instalado), () => setVoz(false)); }, []);
  if (!e) return null;
  const { aula } = e;
  const faltam = aula.pedacos.some((p) => !texto.prontos.includes(p.anexoId));
  // Em qual parágrafo a gravação está.
  let agora = -1;
  texto.falas.forEach((f, i) => { const p = posDe(aula, f.em); if (p !== null && p <= e.pos + 300) agora = i; });
  const passar = () => { setErro(null); void passarParaTexto(aula, setTexto).catch((x) => setErro(mensagem(x))); };
  const copiar = () => void navigator.clipboard.writeText(texto.falas.map((f) => f.texto).join("\n\n")).then(() => recado(t.copiado), () => {});
  return (
    <aside className="aula-painel" aria-label={t.texto}>
      <header><h2>{t.momentos}</h2><button type="button" className="cad-b" aria-label={textos.comum.fechar} onClick={aoFechar}><Nanquim desenho="fechar" className="cad-ic" /></button></header>
      {aula.marcas.length ? (
        <ul>
          {aula.marcas.map((m) => { const p = posDe(aula, m.em); return p === null ? null : (
            <li key={m.em}><button type="button" className="aula-fala" onClick={() => void irPara(Math.max(0, p - 8000), true)}><Nanquim desenho={m.tipo === "importante" ? "estrela" : "pergunta"} className="cad-ic" /><span>{m.tipo === "importante" ? t.importante : t.duvida}</span><small>{relogio(p)}</small></button></li>
          ); })}
        </ul>
      ) : <p className="cad-ajuda">{t.semMomentos}</p>}
      <h2>{t.dito}</h2>
      {texto.falas.length > 0 && (
        <ul>
          {texto.falas.map((f, i) => { const p = posDe(aula, f.em) ?? 0; return (
            <li key={f.em}><button type="button" className="aula-fala dita" aria-current={i === agora ? "true" : undefined} onClick={() => void irPara(p, true)}><small>{relogio(p)}</small><span>{f.texto}</span></button></li>
          ); })}
        </ul>
      )}
      {!faltam && !texto.falas.length && <p className="cad-ajuda">{t.semFala}</p>}
      {meu && passando ? <p className="cad-ajuda" role="status">{t.passando(passando.parte, passando.total)} <button type="button" className="cad-dica-ok" onClick={pararDePassar}>{t.pararTexto}</button></p>
        : faltam && (voz === null ? null : voz ? <div className="cad-lista"><LinhaBalao desenho="falas" nome={texto.falas.length ? t.continuar : t.passar} ajuda={t.passarAjuda} desligado={!!passando} aoTocar={passar} /></div>
          : <p className="cad-ajuda">{noApp ? t.semVoz : t.soWindows}</p>)}
      {erro && <p className="cad-ajuda" role="alert">{erro}</p>}
      {texto.falas.length > 0 && (
        <div className="cad-lista aula-levar">
          {porHtml && <LinhaBalao desenho={onde === "texto" ? "texto" : onde === "quadro" ? "quadro" : "papel"} nome={t.porNo[onde]} aoTocar={() => porHtml(falasEmHtml(aula.nome, texto.falas))} />}
          <LinhaBalao desenho="paginas" nome={t.copiar} aoTocar={copiar} />
        </div>
      )}
    </aside>
  );
}

function JanelaGravacoes({ aberta, aulas, aoFechar, aoOuvir, aoMudar }: { aberta: boolean; aulas: Aula[]; aoFechar: () => void; aoOuvir: (a: Aula) => void; aoMudar: (mudar: (l: Aula[]) => Aula[]) => Promise<void> }) {
  const recado = useRecado();
  const [aberto, setAberto] = useState("");
  const [nome, setNome] = useState("");
  const [apagando, setApagando] = useState<Aula | null>(null);
  const [pronto, setPronto] = useState<File | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (!aberta) { setAberto(""); setPronto(null); } }, [aberta]);
  const abrirLinha = (a: Aula) => { setAberto(aberto === a.id ? "" : a.id); setNome(a.nome); setPronto(null); };
  const arquivo = async (a: Aula) => {
    setOcupado(true);
    recado(t.preparando);
    try {
      const r = await entregarArquivo(nomeDeArquivo(a.nome, "wav"), "audio/wav", await somEmArquivo(a), { nome: "Som", extensao: "wav" });
      if (r.como === "salvo") recado(textos.caderno.enviar.salvo(r.onde ?? ""));
    } catch (e) {
      if (e instanceof PrecisaDeToque) setPronto(e.arquivo);
      else recado(t.naoToca);
    } finally { setOcupado(false); }
  };
  const apagar = async (a: Aula) => {
    if (tocadorAgora()?.aula.id === a.id) fecharAula();
    await aoMudar((l) => l.filter((x) => x.id !== a.id));
    for (const p of a.pedacos) await api.excluirAnexo(p.anexoId).catch(() => {});
    await api.apagarValor(chaveFalas(a.id)).catch(() => {});
  };
  return (
    <>
      <Janela titulo={t.lista} aberta={aberta && !apagando} aoFechar={aoFechar}>
        {!aulas.length && <p className="texto-suave">{t.vazioLista}</p>}
        <ul className="aula-lista">
          {[...aulas].reverse().map((a) => (
            <li key={a.id}>
              <div className="aula-item">
                <button type="button" className="aula-ouvir" onClick={() => aoOuvir(a)}><Nanquim desenho="tocar" className="cad-ic" /><span><b>{a.nome}</b><small>{t.linha(quanto(duracao(a)), megas(tamanho(a)), a.marcas.length)}</small></span></button>
                <button type="button" className="cad-b" aria-label={`${textos.caderno.margem.menu}: ${a.nome}`} aria-expanded={aberto === a.id} onClick={() => abrirLinha(a)}><Nanquim desenho="pontos" className="cad-ic" /></button>
              </div>
              {aberto === a.id && (
                <div className="aula-mais">
                  <form onSubmit={(e) => { e.preventDefault(); const n = nome.trim(); if (n) void aoMudar((l) => l.map((x) => (x.id === a.id ? { ...x, nome: n } : x))).then(() => setAberto("")); }}>
                    <TextField className="campo" value={nome} onChange={setNome} maxLength={120}><Label>{t.nomeCampo}</Label><Input className="entrada-texto sozinha" /></TextField>
                    <Button type="submit" className="botao" isDisabled={!nome.trim() || nome.trim() === a.nome}>{t.salvarNome}</Button>
                  </form>
                  <div className="cad-lista">
                    {pronto ? <LinhaBalao desenho="enviar" nome={textos.caderno.enviar.compartilhar} aoTocar={() => { void navigator.share({ files: [pronto], title: pronto.name }).catch(() => {}); setPronto(null); }} />
                      : <LinhaBalao desenho="enviar" nome={t.arquivo} desligado={ocupado} aoTocar={() => void arquivo(a)} />}
                    <LinhaBalao desenho="lixeira" nome={t.apagar} aoTocar={() => setApagando(a)} />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Janela>
      <Confirmar titulo={t.apagarTitulo} texto={apagando ? t.apagarTexto(apagando.nome) : ""} confirmar={t.apagar} aberta={apagando !== null}
        aoCancelar={() => setApagando(null)} aoConfirmar={() => { const a = apagando!; setApagando(null); void apagar(a); }} />
    </>
  );
}

/** Tudo o que a tela de um caderno precisa para gravar e ouvir. */
export function useAula(caderno: { id: string; nome: string }, opcoes: { documento?: boolean; quadro?: boolean; porHtml?: (html: string) => void }) {
  const recado = useRecado();
  const mudancas = useMudancas();
  const g = useGravador(), guardada = useAulaGuardada();
  const ouvindo = useDoTocador((e) => e?.cadernoId === caderno.id);
  const [aulas, setAulas] = useState<Aula[]>([]);
  const [lista, setLista] = useState(false), [explicar, setExplicar] = useState(false), [painel, setPainel] = useState(false);
  const daqui = g?.cadernoId === caderno.id, acabou = guardada?.cadernoId === caderno.id ? guardada.aula : null;
  useEffect(() => cadernoAberto(caderno.id), [caderno.id]);
  useEffect(() => { let vivo = true; void api.lerValor(chaveAulas(caderno.id)).then((v) => { if (vivo) setAulas(lerAulas(v)); }, () => {}); return () => { vivo = false; }; }, [caderno.id, mudancas, acabou]);
  // Achado numa gravação: abre nela, parada naquele momento (o som só toca quando a pessoa pede).
  useEffect(() => {
    const ver = () => {
      const p = achadoDe(caderno.id), a = p?.aulaId ? aulas.find((x) => x.id === p.aulaId) : undefined;
      if (!p || !a) return;
      achadoVisto(p);
      esquecerGuardada();
      abrirAula(caderno.id, a, posDe(a, p.em) ?? 0);
      setPainel(true);
    };
    ver();
    return ouvirAchado(ver);
  }, [aulas, caderno.id]);
  // Sair do caderno para de tocar (a gravação, não: ela continua com o aviso à vista).
  useEffect(() => () => { if (tocadorAgora()?.cadernoId === caderno.id) fecharAula(); }, [caderno.id]);
  useEffect(() => { if (!ouvindo) setPainel(false); }, [ouvindo]);

  const aoErro = useCallback((e: unknown) => recado(e instanceof ErroMic ? t.erros[e.motivo] : mensagem(e)), [recado]);
  const comecar = () => {
    setExplicar(false);
    gravarPref("aula-explicada", "1");
    fecharAula();
    const d = new Date();
    const nome = t.nome(d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" }), d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h"));
    void comecarAula(caderno, nome).catch(aoErro);
  };
  const gravar = () => { if (g) return; if (lerPref("aula-explicada")) comecar(); else setExplicar(true); };
  const ouvir = (a: Aula) => { setLista(false); esquecerGuardada(); abrirAula(caderno.id, a); void irPara(0, true); };
  const mudar = async (f: (l: Aula[]) => Aula[]) => { setAulas(await mudarAulas(caderno.id, f)); };

  /** As linhas dos balões: gravar (no "+") e as gravações (no "…"). */
  const linhaGravar = (fechar: () => void) => <LinhaBalao desenho="microfone" nome={g ? t.menuGravando : t.menu} ajuda={daqui ? t.menuGravandoAjuda : g ? t.fora(g.cadernoNome) : t.menuAjuda} desligado={!!g} aoTocar={() => { fechar(); gravar(); }} />;
  const linhaLista = (fechar: () => void) => (aulas.length ? <LinhaBalao desenho="microfone" nome={t.lista} ajuda={t.listaAjuda(aulas.length)} aoTocar={() => { fechar(); setLista(true); }} /> : null);
  const faixa = daqui ? <FaixaGravando aoErro={aoErro} aoVazia={() => recado(t.vazia)} />
    : ouvindo ? <FaixaOuvindo documento={!!opcoes.documento} textoAberto={painel} aoTexto={() => setPainel(!painel)} />
    : acabou ? (
      <div className="aula-faixa" role="status">
        <span className="aula-aviso">{t.guardada(quanto(duracao(acabou)))}</span>
        <span className="aula-botoes"><BotaoFaixa desenho="tocar" nome={t.ouvir} aoTocar={() => ouvir(acabou)} /><BotaoFaixa nome={textos.comum.fechar} aoTocar={esquecerGuardada} /></span>
      </div>
    ) : null;
  const telas = (
    <>
      {ouvindo && painel && <PainelTexto porHtml={opcoes.porHtml} onde={opcoes.documento ? "texto" : opcoes.quadro ? "quadro" : "caderno"} aoFechar={() => setPainel(false)} />}
      <JanelaGravacoes aberta={lista} aulas={aulas} aoFechar={() => setLista(false)} aoOuvir={ouvir} aoMudar={mudar} />
      <Janela titulo={t.primeira.titulo} aberta={explicar} aoFechar={() => setExplicar(false)} pequena>
        {t.primeira.linhas.map((l) => <p key={l}>{l}</p>)}
        {deTablet() && <p>{t.primeira.tablet}</p>}
        <div className="janela-acoes"><Button className="botao" onPress={() => setExplicar(false)}>{t.primeira.cancelar}</Button><Button className="botao principal" onPress={comecar}>{t.primeira.comecar}</Button></div>
      </Janela>
    </>
  );
  return { linhaGravar, linhaLista, faixa, telas, gravar };
}
