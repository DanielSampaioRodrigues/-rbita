import { useEffect, useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { inicioDoDia, somarDias, chaveDia, diasEntre } from "../agenda/datas";
import { api, type Remedio, type RegistroSaude } from "../api";
import { useRecado } from "../app/Recado";
import { Aviso } from "../componentes/Campo";
import { Janela } from "../componentes/Janela";
import { Segmentado } from "../componentes/Segmentado";
import { BotaoPdf } from "../exportar/BotaoPdf";
import { folhaEmPdf, semMarcas } from "../exportar/folha";
import { PreviaFolha } from "../exportar/PreviaFolha";
import { textos } from "../textos/pt-BR";
import { useLoja } from "../valores";
import { faixaEmPalavras } from "./AbaCiclo";
import { contar, emOrdem, intervalos, type DadosCiclo } from "./contaCiclo";
import { lojaCiclo } from "./ligarCiclo";
import { guardados, marcados, vacinasEmOrdem, type DadosExame, type DadosVacina } from "./listaExames";
import { montarResumo, PARTES_DO_RESUMO, type ParteDoResumo } from "./resumo";

const t = textos.saude.resumo;
const te = textos.saude.exames;
const tc = textos.saude.ciclo;
const fmtMomento = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
type Periodo = "7" | "30" | "90";
const br = (iso: string) => iso.split("-").reverse().join("/");

/** Exames, vacinas e ciclo em linhas curtas, para a folha. */
async function lerFichas(hoje: string): Promise<{ exames: string[]; ciclo: string[] }> {
  const [es, vs, cs] = await Promise.all([api.listarFichas<DadosExame>("exame"), api.listarFichas<DadosVacina>("vacina"), api.listarFichas<DadosCiclo>("ciclo")]);
  const juntar = (nome: string, ...x: (string | false)[]) => `**${nome}**${x.filter(Boolean).map((y) => `, ${y}`).join("")}`;
  const exames = [
    ...guardados(es).slice(0, 12).map((e) => juntar(e.titulo, e.dados.data && br(e.dados.data), e.estado === "esperando" && te.esperando, e.notas.replace(/\s*\n\s*/g, " · "))),
    ...marcados(es).map((e) => juntar(e.titulo, e.dados.data ? `marcado para ${br(e.dados.data)}` : te.semData)),
    ...vacinasEmOrdem(vs).map((v) => juntar(`Vacina: ${v.titulo}`, v.dados.tomada && t.tomadaEm(br(v.dados.tomada)), v.dados.data && `${te.proximaDose} em ${br(v.dados.data)}`)),
  ];
  const ord = emOrdem(cs, hoje), conta = contar(cs, hoje), ints = intervalos(ord);
  const ciclo = !ord.length ? [] : [
    ...(conta ? [`${tc.dia(conta.dia)} do ciclo. Próxima estimada ${faixaEmPalavras(conta.de, conta.ate, hoje)}`] : []),
    ...(ints.length ? [`Duração dos últimos ciclos: ${ints.join(", ")} dias`] : []),
    ...[...ord].reverse().slice(0, 6).map((c) => `Começou em ${br(c.dados.inicio)}${c.dados.fim ? `, durou ${tc.duracao(diasEntre(c.dados.inicio, c.dados.fim) + 1)}` : ""}`),
  ];
  return { exames, ciclo };
}

/** "Levar para a consulta": uma folha só, com o que a pessoa escolher mostrar. */
export function JanelaResumoConsulta({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const comCiclo = !!useLoja(lojaCiclo).ligado;
  const [periodo, setPeriodo] = useState<Periodo>("30");
  // O ciclo entra só se a pessoa puser: é o mais íntimo da folha.
  const [partes, setPartes] = useState<ParteDoResumo[]>(["sentindo", "remedios", "exames", "perguntas"]);
  const [remedios, setRemedios] = useState<Remedio[]>([]);
  const [registros, setRegistros] = useState<RegistroSaude[]>([]);
  const [fichas, setFichas] = useState<{ exames: string[]; ciclo: string[] }>({ exames: [], ciclo: [] });
  const [perguntas, setPerguntas] = useState<{ profissional: string; texto: string }[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const recado = useRecado();

  useEffect(() => {
    if (!aberta) return;
    setErro(null);
    const ate = somarDias(inicioDoDia(new Date()), 1);
    Promise.all([api.listarRemedios(), api.listarRegistrosSaude(somarDias(ate, -Number(periodo)).getTime(), ate.getTime())]).then(
      ([rs, regs]) => {
        setRemedios(rs);
        setRegistros(regs);
      },
      (e) => setErro(e instanceof Error ? e.message : String(e)),
    );
  }, [aberta, periodo]);

  // Perguntas em aberto, de todos os profissionais, e as fichas de exames e ciclo.
  useEffect(() => {
    if (!aberta) return;
    lerFichas(chaveDia(new Date())).then(setFichas, () => {});
    api.listarProfissionais().then(async (ps) => {
      const listas = await Promise.all(
        ps.map(async (p) => (await api.listarNotasCuidado(p.id, "pergunta")).filter((n) => !n.feita).map((n) => ({ profissional: p.nome, texto: n.texto }))),
      );
      setPerguntas(listas.flat());
    }, () => setPerguntas([]));
  }, [aberta]);

  const visiveis = PARTES_DO_RESUMO.filter((p) => p !== "ciclo" || comCiclo);
  const escolhidas = visiveis.filter((p) => partes.includes(p));
  const hoje = chaveDia(new Date());
  const texto = useMemo(
    () => montarResumo({ remedios, registros, periodoDias: Number(periodo), ate: hoje, formatarMomento: (ms) => fmtMomento.format(ms), perguntas, ...fichas, partes: escolhidas }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [remedios, registros, periodo, perguntas, fichas, hoje, escolhidas.join()],
  );

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(semMarcas(texto));
      recado(t.copiado);
    } catch {
      setErro(t.semCopia);
    }
  };

  return (
    <Janela titulo={t.titulo} aberta={aberta} aoFechar={aoFechar} larga>
      <div className="formulario">
        <p>{t.intro}</p>
        <div className="escolhas" role="group" aria-label={t.mostrar}>
          {visiveis.map((p) => (
            <Button key={p} className="escolha" aria-pressed={partes.includes(p)} onPress={() => setPartes((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]))}>{t.partes[p]}</Button>
          ))}
        </div>
        {escolhidas.includes("sentindo") && (
          <Segmentado
            rotulo={t.periodo}
            valor={periodo}
            aoMudar={setPeriodo}
            opcoes={[
              { valor: "7", nome: t.periodos[7] },
              { valor: "30", nome: t.periodos[30] },
              { valor: "90", nome: t.periodos[90] },
            ]}
          />
        )}
        {escolhidas.length === 0 ? <p className="texto-suave">{t.nada}</p> : <PreviaFolha texto={texto} rotulo={t.previa} />}
        <Aviso>{erro}</Aviso>
        <div className="janela-acoes">
          <Button className="botao" onPress={aoFechar}>{textos.comum.fechar}</Button>
          {escolhidas.length > 0 && <Button className="botao" onPress={() => void copiar()}>{t.copiar}</Button>}
          {escolhidas.length > 0 && <BotaoPdf principal nome={t.arquivo(br(hoje).replaceAll("/", "-"))} fazer={() => folhaEmPdf(t.titulo, texto)} />}
        </div>
      </div>
    </Janela>
  );
}
