import { useEffect, useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { chaveDia, expandir, inicioDoDia, somarDias, type Ocorrencia } from "../agenda/datas";
import { api, type Caderno, type Livro, type Projeto, type RegistroEnergia } from "../api";
import { pedirAbrir } from "../app/abrirDepois";
import { primeiroDia, useLembrarCopia } from "../app/lembrarCopia";
import type { Secao } from "../app/secoes";
import { GuardarCopia } from "../componentes/GuardarCopia";
import { useMudancas } from "../dados";
import { formatarMoeda } from "../dinheiro/moeda";
import { contasAVencer, type ContaAVencer } from "../dinheiro/visao";
import { EnergiaAgora } from "../energia/EnergiaAgora";
import { usePreferencias } from "../estado";
import { useFichas } from "../fichas";
import { faixasDoDia, horaDecimal, horaTexto } from "../hoje/anel";
import { costume, formaDaEnergia, separarMarcas } from "../hoje/roda";
import { abertas, type DadosFazer } from "../hoje/listaFazer";
import { ParaFazer } from "../hoje/ParaFazer";
import { Roda } from "../hoje/RodaDoDia";
import { marcados, type DadosExame, type Exame } from "../saude/listaExames";
import { textos } from "../textos/pt-BR";

const t = textos.hoje;
const fmtDia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

interface Props {
  aoAbrirProjeto: (id: string) => void;
  aoIr: (secao: Secao) => void;
  aoLigarBaixa: () => void;
  aoAjuda: () => void;
}

/** O relógio da tela: anda de meio em meio minuto (a roda não precisa de mais que isso). */
function useAgora(): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setAgora(new Date()), 30_000); return () => clearInterval(id); }, []);
  return agora;
}

/** Os cadernos abertos em abas (o primeiro é o de onde a pessoa parou). */
function abasGuardadas(): string[] {
  try { const v = JSON.parse(localStorage.getItem("caderno-abas") || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

const formatoDia = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });

/** Quantos dias para trás entram na estimativa da energia. */
const DIAS_DE_COSTUME = 28;

/**
 * Hoje: a tela de entrada. A roda mostra o dia inteiro (onde estou, o que vem, quanto falta) e a
 * energia; do lado, o que vem e o "continuar". Retomar importa tanto quanto começar.
 */
export function Hoje({ aoAbrirProjeto, aoIr, aoLigarBaixa, aoAjuda }: Props) {
  const agora = useAgora();
  const mudancas = useMudancas();
  const { prefs, mudar } = usePreferencias();
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [cadernos, setCadernos] = useState<Caderno[]>([]);
  const [livros, setLivros] = useState<Livro[]>([]);
  const [aVencer, setAVencer] = useState<ContaAVencer[]>([]);
  const [paraPegar, setParaPegar] = useState(0);
  const [preparos, setPreparos] = useState<Exame[]>([]);
  const [energia, setEnergia] = useState<RegistroEnergia[]>([]);
  const fazer = useFichas<DadosFazer>("fazer");
  const [viva, setViva] = useState<string | null>(null);
  const [copiando, setCopiando] = useState(false);
  const copia = useLembrarCopia();
  // No primeiro dia não há o que recuperar: o convite espera o dia seguinte.
  const recuperar = prefs.recuperacaoPendente && !primeiroDia(prefs, agora);
  const chaveDoDia = inicioDoDia(agora).getTime();
  const esconde = (s: Secao) => prefs.menu.ocultos.includes(s);

  useEffect(() => {
    const de = new Date(chaveDoDia), ate = somarDias(de, 1);
    api.listarEventos(de.getTime(), ate.getTime()).then((es) => setOcorrencias(expandir(es, de, ate)), () => {});
    api.listarEnergia(somarDias(de, -DIAS_DE_COSTUME).getTime(), ate.getTime()).then(setEnergia, () => {});
    api.listarProjetos().then((ps) => setProjetos(ps.filter((p) => p.estado === "ativo")), () => {});
    api.listarCadernos().then(setCadernos, () => {});
    api.listarFichas("compra").then((cs) => setParaPegar(cs.filter((c) => c.estado === "pegar").length), () => {});
    // Exame de amanhã aparece na véspera, por causa do preparo (jejum, por exemplo).
    const amanha = chaveDia(somarDias(de, 1));
    if (prefs.menu.ocultos.includes("saude")) setPreparos([]);
    else api.listarFichas<DadosExame>("exame").then((es) => setPreparos(marcados(es).filter((e) => e.dados.data === amanha)), () => {});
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
  const { marcas, habitual } = useMemo(() => {
    const m = separarMarcas(energia, new Date(chaveDoDia));
    return { marcas: m.hoje, habitual: costume(m.antes) };
  }, [energia, chaveDoDia]);
  const forma = useMemo(() => formaDaEnergia(marcas, hora, habitual, prefs.estimarEnergia), [marcas, hora, habitual, prefs.estimarEnergia]);
  const poucaEnergia = marcas.length > 0 && marcas[marcas.length - 1].nivel <= 1;
  const dataPorExtenso = fmtDia.format(agora);
  const titulo = dataPorExtenso.charAt(0).toUpperCase() + dataPorExtenso.slice(1).replace("-feira", "");

  // Continuar: o caderno da primeira aba, a lista de compras, os projetos ativos e os livros em leitura. No máximo quatro.
  const cadernoAberto = useMemo(() => { const abas = abasGuardadas(); return cadernos.find((c) => c.id === abas[0]); }, [cadernos]);
  const continuar = [
    ...(cadernoAberto && !esconde("caderno") ? [{ id: `c-${cadernoAberto.id}`, secao: "caderno" as Secao, nome: cadernoAberto.nome, det: t.tipos.caderno, abrir: () => { pedirAbrir("caderno", cadernoAberto.id); aoIr("caderno"); } }] : []),
    ...(paraPegar && !esconde("compras") ? [{ id: "compras", secao: "compras" as Secao, nome: textos.compras.noHoje, det: textos.compras.quantas(paraPegar), abrir: () => aoIr("compras") }] : []),
    ...(esconde("projetos") ? [] : projetos.slice(0, 2).map((p) => ({ id: `p-${p.id}`, secao: "projetos" as Secao, nome: p.titulo, det: p.ondeParei?.texto ? t.ondeParei(p.ondeParei.texto) : t.tipos.projeto, abrir: () => aoAbrirProjeto(p.id) }))),
    ...(esconde("leitura") ? [] : livros.slice(0, 2).map((l) => ({ id: `l-${l.id}`, secao: "leitura" as Secao, nome: l.titulo, det: l.ondeParei ? t.ondeParei(l.ondeParei) : l.autor || t.tipos.livro, abrir: () => { pedirAbrir("livro", l.id); aoIr("leitura"); } }))),
  ].slice(0, 4);

  return (
    <div className="pagina pagina-hoje">
      {recuperar && (
        <div className="hoje-recado">
          <p>{t.recuperacao}</p>
          <div className="linha-ajuste">
            <Button className="botao principal" onPress={() => setCopiando(true)}>{t.recuperacaoSim}</Button>
            <Button className="botao" onPress={() => mudar({ recuperacaoPendente: false, copiaAdiada: Date.now() })}>{t.recuperacaoNao}</Button>
          </div>
        </div>
      )}
      {copia.lembrar && (
        <div className="hoje-recado">
          <p>{copia.dias === null ? textos.copia.nunca : textos.copia.faz(copia.dias)}</p>
          <div className="linha-ajuste">
            <Button className="botao principal" onPress={() => setCopiando(true)}>{textos.copia.agora}</Button>
            <Button className="botao" onPress={() => mudar({ copiaAdiada: Date.now() })}>{textos.copia.agoraNao}</Button>
            <Button className="link" onPress={() => mudar({ lembrarCopia: false })}>{textos.copia.naoLembrar}</Button>
          </div>
        </div>
      )}
      <GuardarCopia aberta={copiando} aoFechar={() => setCopiando(false)} />

      <div className="hoje-grade">
        <div>
          <Roda faixas={faixas} agora={hora} marcas={marcas} forma={forma} viva={viva} aoApontar={setViva} />
          <EnergiaAgora />
          {poucaEnergia && <p className="hoje-essencial"><Button className="texto-botao" onPress={aoLigarBaixa}>{t.soEssencial}</Button></p>}
        </div>

        <div className="hoje-coluna">
          <h1>{titulo}</h1>
          <section aria-label={t.oQueVem}>
            {diaInteiro.map((o) => (
              <Button key={o.evento.id + o.dia} className="linha" onPress={() => aoIr("agenda")}>
                <span className="linha-hora">{t.diaTodo}</span>
                <span className="linha-txt"><span className="linha-nome">{o.evento.titulo}</span></span>
              </Button>
            ))}
            {aindaVem.map((f) => (
              <Button key={f.id} className={viva === f.id ? "linha viva" : "linha"} onPress={() => aoIr("agenda")} onHoverStart={() => setViva(f.id)} onHoverEnd={() => setViva(null)} onFocus={() => setViva(f.id)} onBlur={() => setViva(null)}>
                <span className="linha-hora">{horaTexto(f.ini)}</span>
                <span className="linha-txt"><span className="linha-nome">{f.titulo}</span><small>{f.ini <= hora ? t.acontecendo(horaTexto(f.fim)) : t.ate(horaTexto(f.fim))}</small></span>
              </Button>
            ))}
            {aVencer.map(({ conta: c, dias: d, vence }) => (
              <Button key={c.id} className="linha" onPress={() => aoIr("dinheiro")}>
                <span className="linha-hora">{formatoDia.format(new Date(`${vence}T00:00:00`)).replace(".", "").replace(" de ", " ")}</span>
                <span className="linha-txt"><span className="linha-nome">{c.nome}</span><small>{textos.dinheiro.contas.faltamDias(d).toLocaleLowerCase("pt-BR")}</small></span>
                <span className="linha-valor">{formatarMoeda(c.centavos)}</span>
              </Button>
            ))}
            {preparos.map((e) => (
              <Button key={e.id} className="linha" onPress={() => { pedirAbrir("abaSaude", "exames"); aoIr("saude"); }}>
                <span className="linha-hora">{t.amanha}</span>
                <span className="linha-txt"><span className="linha-nome">{e.titulo}</span><small>{[e.dados.hora && textos.saude.exames.as(e.dados.hora), e.dados.preparo].filter(Boolean).join(", ")}</small></span>
              </Button>
            ))}
            {aindaVem.length + diaInteiro.length + aVencer.length + preparos.length === 0 && <p className="linha vazia">{!faixas.length ? t.nada : fazer && abertas(fazer).length ? t.nadaMarcado : t.acabou}</p>}
          </section>

          {fazer && <ParaFazer lista={fazer} agora={agora} />}

          <section aria-labelledby="hoje-continuar">
            <h2 id="hoje-continuar">{t.continuar}</h2>
            {continuar.length === 0 ? (
              <p className="linha vazia"><span>{t.nadaContinuar} <Button className="link" onPress={aoAjuda}>{t.primeirosPassos}</Button></span></p>
            ) : continuar.map((x) => (
              <Button key={x.id} className="linha" onPress={x.abrir}>
                <span className="linha-txt"><span className="linha-nome">{x.nome}</span><small>{x.det}</small></span>
              </Button>
            ))}
          </section>

          {!esconde("foco") && <div><Button className="botao principal" onPress={() => aoIr("foco")}>{t.comecarFoco}</Button></div>}
        </div>
      </div>
    </div>
  );
}
