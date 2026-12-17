import { useEffect, useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { expandir, inicioDoDia, somarDias, type Ocorrencia } from "../agenda/datas";
import { api, type Caderno, type Livro, type Projeto } from "../api";
import { pedirAbrir } from "../app/abrirDepois";
import { Astro, type Secao } from "../app/secoes";
import { useMudancas } from "../dados";
import { diaCurto } from "../dinheiro/EsteMes";
import { formatarMoeda } from "../dinheiro/moeda";
import { contasAVencer, type ContaAVencer } from "../dinheiro/visao";
import { RegistroRapido } from "../energia/Energia";
import { usePreferencias } from "../estado";
import { AnelDoDia, corDaFaixa } from "../hoje/AnelDoDia";
import { faixasDoDia, horaDecimal, horaTexto, situacaoDe } from "../hoje/anel";
import { ChevronRight } from "../icones";
import { textos } from "../textos/pt-BR";

const t = textos.hoje;
const fmtDia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

interface Props {
  aoAbrirProjeto: (id: string) => void;
  aoIr: (secao: Secao) => void;
  aoLigarBaixa: () => void;
}

/** O relógio da tela: anda de meio em meio minuto (o anel não precisa de mais que isso). */
function useAgora(): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setAgora(new Date()), 30_000); return () => clearInterval(id); }, []);
  return agora;
}

/** Os cadernos abertos em abas (o primeiro é o de onde a pessoa parou). */
function abasGuardadas(): string[] {
  try { const v = JSON.parse(localStorage.getItem("caderno-abas") || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

/**
 * Hoje: a tela de entrada. O dia aparece inteiro num anel (onde estou, o que vem, quanto falta),
 * com a lista do que vem e o "continuar de onde parei". Retomar importa tanto quanto começar.
 */
export function Hoje({ aoAbrirProjeto, aoIr, aoLigarBaixa }: Props) {
  const agora = useAgora();
  const mudancas = useMudancas();
  const { prefs, mudar } = usePreferencias();
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [cadernos, setCadernos] = useState<Caderno[]>([]);
  const [livros, setLivros] = useState<Livro[]>([]);
  const [aVencer, setAVencer] = useState<ContaAVencer[]>([]);
  const [viva, setViva] = useState<string | null>(null);
  const chaveDoDia = inicioDoDia(agora).getTime();
  const esconde = (s: Secao) => prefs.menu.ocultos.includes(s);

  useEffect(() => {
    const de = new Date(chaveDoDia), ate = somarDias(de, 1);
    api.listarEventos(de.getTime(), ate.getTime()).then((es) => setOcorrencias(expandir(es, de, ate)), () => {});
    api.listarProjetos().then((ps) => setProjetos(ps.filter((p) => p.estado === "ativo")), () => {});
    api.listarCadernos().then(setCadernos, () => {});
    api.listarLivros().then((ls) => setLivros(ls.filter((l) => l.status === "lendo")), () => {});
    // Contas fixas no prazo do aviso (só se o Dinheiro não estiver escondido).
    if (prefs.menu.ocultos.includes("dinheiro")) setAVencer([]);
    else {
      const desde = new Date(de.getFullYear(), de.getMonth(), 1).getTime();
      Promise.all([api.listarContas(), api.listarGastos(desde, somarDias(de, 40).getTime())])
        .then(([cs, gs]) => setAVencer(contasAVencer(cs, gs, new Date())), () => {});
    }
  }, [mudancas, chaveDoDia, prefs.menu.ocultos]);

  const hora = horaDecimal(agora);
  const faixas = useMemo(() => faixasDoDia(ocorrencias, new Date(chaveDoDia)), [ocorrencias, chaveDoDia]);
  const diaInteiro = ocorrencias.filter((o) => o.evento.diaInteiro);
  const aindaVem = faixas.filter((f) => f.fim > hora);
  const sit = situacaoDe(faixas, hora);
  const frase = sit.tipo === "em" ? t.em(sit.faixa.titulo) : sit.tipo === "livreAte" ? t.livreAte(horaTexto(sit.hora)) : t.livre;
  const dataPorExtenso = fmtDia.format(agora);
  const titulo = dataPorExtenso.charAt(0).toUpperCase() + dataPorExtenso.slice(1).replace("-feira", "");

  // Continuar de onde parei: o caderno da primeira aba, os projetos ativos e os livros em leitura.
  const cadernoAberto = useMemo(() => { const abas = abasGuardadas(); return cadernos.find((c) => c.id === abas[0]); }, [cadernos]);
  const continuar = [
    ...(cadernoAberto && !esconde("caderno") ? [{ id: `c-${cadernoAberto.id}`, secao: "caderno" as Secao, nome: cadernoAberto.nome, det: t.tipos.caderno, abrir: () => { pedirAbrir("caderno", cadernoAberto.id); aoIr("caderno"); } }] : []),
    ...(esconde("projetos") ? [] : projetos.slice(0, 3).map((p) => ({ id: `p-${p.id}`, secao: "projetos" as Secao, nome: p.titulo, det: p.ondeParei?.texto ? t.ondeParei(p.ondeParei.texto) : t.tipos.projeto, abrir: () => aoAbrirProjeto(p.id) }))),
    ...(esconde("leitura") ? [] : livros.slice(0, 2).map((l) => ({ id: `l-${l.id}`, secao: "leitura" as Secao, nome: l.titulo, det: l.ondeParei ? t.ondeParei(l.ondeParei) : l.autor || t.tipos.livro, abrir: () => { pedirAbrir("livro", l.id); aoIr("leitura"); } }))),
  ];

  return (
    <div className="pagina pagina-hoje">
      <header className="cabeca">
        <div>
          <h1>{titulo}</h1>
          <p className="pagina-intro sempre">{t.intro}</p>
        </div>
      </header>

      {prefs.recuperacaoPendente && (
        <div className="hoje-recado">
          <p>{textos.orbita.recuperacao}</p>
          <div className="linha-ajuste">
            <Button className="botao principal" onPress={() => { mudar({ recuperacaoPendente: false }); aoIr("ajustes"); }}>{textos.orbita.recuperacaoSim}</Button>
            <Button className="botao" onPress={() => mudar({ recuperacaoPendente: false })}>{textos.orbita.recuperacaoNao}</Button>
          </div>
        </div>
      )}

      <div className="hoje-grade">
        <div className="hoje-anel">
          <AnelDoDia faixas={faixas} agora={hora} viva={viva} aoApontar={setViva} rotulo={t.rotuloAnel(horaTexto(hora), faixas.map((f) => `${horaTexto(f.ini)} ${f.titulo}`))}>
            <span className="anel-agora">{t.agora}</span>
            <span className="anel-relogio">{horaTexto(hora)}</span>
            <span className="anel-frase">{frase}</span>
            {!esconde("foco") && <Button className="botao sol" onPress={() => aoIr("foco")}>{t.comecarFoco}</Button>}
          </AnelDoDia>
          <div className="anel-legenda" aria-hidden="true">
            <span><i className="o" /> {t.legenda.agora}</span><span><i /> {t.legenda.passou}</span><span><i className="s" /> {t.legenda.noite}</span>
          </div>
        </div>

        <div className="hoje-coluna">
          <section className="bloco" aria-labelledby="hoje-vem">
            <h2 id="hoje-vem">{t.oQueVem}</h2>
            {diaInteiro.length > 0 && (
              <p className="hoje-dia-inteiro">{diaInteiro.map((o) => <span key={o.evento.id + o.dia} className="etiqueta-dia">{o.evento.titulo}</span>)}</p>
            )}
            {aindaVem.length === 0 ? (
              <p className="linha vazia">{faixas.length ? t.acabou : t.nada}</p>
            ) : aindaVem.map((f) => (
              <Button key={f.id} className={viva === f.id ? "linha viva" : "linha"} onPress={() => aoIr("agenda")} onHoverStart={() => setViva(f.id)} onHoverEnd={() => setViva(null)} onFocus={() => setViva(f.id)} onBlur={() => setViva(null)}>
                <span className="linha-hora">{horaTexto(f.ini)}</span>
                <span className="conta" style={{ "--cor": corDaFaixa(f) } as React.CSSProperties} aria-hidden="true" />
                <span className="linha-txt">{f.titulo}<small>{f.ini <= hora ? t.acontecendo(horaTexto(f.fim)) : t.ate(horaTexto(f.fim))}</small></span>
                <ChevronRight aria-hidden="true" size="1.1em" className="linha-seta" />
              </Button>
            ))}
            {aVencer.map(({ conta: c, dias: d, vence }) => (
              <Button key={c.id} className="linha" onPress={() => aoIr("dinheiro")}>
                <Astro secao="dinheiro" pequeno />
                <span className="linha-txt">{c.nome}<small>{textos.dinheiro.contas.faltamDias(d).toLocaleLowerCase("pt-BR")} ({diaCurto(vence)})</small></span>
                <span className="linha-valor">{formatarMoeda(c.centavos)}</span>
              </Button>
            ))}
          </section>

          <section className="bloco" aria-labelledby="hoje-continuar">
            <h2 id="hoje-continuar">{t.continuar}</h2>
            {continuar.length === 0 ? (
              <p className="linha vazia">{t.nadaContinuar}</p>
            ) : continuar.map((x) => (
              <Button key={x.id} className="linha" onPress={x.abrir}>
                <Astro secao={x.secao} />
                <span className="linha-txt">{x.nome}<small>{x.det}</small></span>
                <ChevronRight aria-hidden="true" size="1.1em" className="linha-seta" />
              </Button>
            ))}
          </section>

          {!esconde("saude") && <section className="bloco hoje-energia"><RegistroRapido /></section>}

          <div className="links">
            <Button className="link" onPress={aoLigarBaixa}>{textos.energia.ligarBaixa}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
