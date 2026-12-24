import { useEffect, useState } from "react";
import { Button } from "react-aria-components";
import { chaveDia, dataCurta, inicioDoDia, quandoFoi, somarDias } from "../agenda/datas";
import { api, type AvisoSaude, type Profissional, type RegistroSaude } from "../api";
import { useRecado } from "../app/Recado";
import { useMudancas } from "../dados";
import { useFichas } from "../fichas";
import { textos } from "../textos/pt-BR";
import { useLoja } from "../valores";
import { ItemRegistro } from "./ItemRegistro";
import { ligarCiclo, lojaCiclo } from "./ligarCiclo";
import { proximoNaSaude, type DadosExame, type DadosVacina } from "./listaExames";
import { JanelaComoEstou } from "./RegistroRapido";
import { CartaoRemediosHoje } from "./RemediosHoje";
import type { AbaSaude } from "./Saude";

const t = textos.saude;

/** Aba "Hoje": o registro rápido, os remédios do dia, o que vem e o que já foi registrado. */
export function AbaHoje({ aoIrPara }: { aoIrPara: (aba: AbaSaude) => void }) {
  const [comoEstou, setComoEstou] = useState(false);
  const [registros, setRegistros] = useState<RegistroSaude[]>([]);
  const [alertas, setAlertas] = useState<AvisoSaude[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const exames = useFichas<DadosExame>("exame") ?? [];
  const vacinas = useFichas<DadosVacina>("vacina") ?? [];
  const mudancas = useMudancas();
  const hoje = chaveDia(new Date());

  useEffect(() => {
    const de = inicioDoDia(new Date());
    api.listarRegistrosSaude(de.getTime(), somarDias(de, 1).getTime()).then(
      (rs) => setRegistros([...rs].sort((a, b) => b.momento - a.momento)),
      () => {},
    );
    api.alertasSaude(hoje).then(setAlertas, () => {});
    api.listarProfissionais().then(setProfissionais, () => {});
  }, [hoje, mudancas]);

  const vem = proximoNaSaude(exames, vacinas, hoje);
  const oQueVem = [
    ...profissionais.filter((p) => p.proximaConsulta && p.proximaConsulta >= hoje).map((p) => ({ id: p.id, data: p.proximaConsulta, nome: p.nome, det: [p.especialidade, quandoFoi(p.proximaConsulta, hoje)], aba: "consultas" as AbaSaude })),
    ...(vem ? [{ id: vem.ficha.id, data: vem.ficha.dados.data, nome: vem.ficha.titulo, det: [vem.tipo === "exame" ? (vem.ficha.dados as DadosExame).preparo : t.exames.quandoVacina, quandoFoi(vem.ficha.dados.data, hoje)], aba: "exames" as AbaSaude }] : []),
  ].sort((a, b) => a.data.localeCompare(b.data)).slice(0, 3);

  return (
    <>
      <div className="botoes">
        <Button className="botao principal" onPress={() => setComoEstou(true)}>{t.hoje.comoEstou}</Button>
      </div>
      <div className="dois">
        <section className="bloco" aria-labelledby="remedios-hoje">
          <h2 id="remedios-hoje">{t.remediosHoje}</h2>
          <CartaoRemediosHoje />
          {alertas.length > 0 && (
            <p className="texto-suave">{t.hoje.avisosRemedios(alertas.length)} <Button className="texto-botao" onPress={() => aoIrPara("remedios")}>{t.hoje.verAvisos}</Button></p>
          )}
        </section>
        <div className="coluna">
          {oQueVem.length > 0 && (
            <section className="bloco" aria-labelledby="saude-vem">
              <h2 id="saude-vem">{t.hoje.oQueVem}</h2>
              {oQueVem.map((x) => (
                <Button key={x.id} className="linha" onPress={() => aoIrPara(x.aba)}>
                  <span className="linha-hora data">{dataCurta(x.data, hoje)}</span>
                  <span className="linha-txt"><span className="linha-nome">{x.nome}</span><small>{x.det.filter(Boolean).join(", ")}</small></span>
                </Button>
              ))}
            </section>
          )}
          <section className="bloco" aria-labelledby="saude-registros-hoje">
            <h2 id="saude-registros-hoje">{t.hoje.registrosHoje}</h2>
            {registros.length === 0 ? (
              <p className="linha vazia">{t.hoje.semRegistrosHoje}</p>
            ) : (
              <ul className="lista-simples sem-marcador saude-registros">
                {registros.map((r) => <ItemRegistro key={r.id} registro={r} />)}
              </ul>
            )}
          </section>
        </div>
      </div>
      <OfertaDoCiclo />
      <JanelaComoEstou aberta={comoEstou} aoFechar={() => setComoEstou(false)} />
    </>
  );
}

/** Pergunta uma vez se a pessoa quer acompanhar o ciclo menstrual. Depois da resposta, some. */
function OfertaDoCiclo() {
  const { ligado } = useLoja(lojaCiclo);
  const recado = useRecado();
  if (ligado !== null || !lojaCiclo.carregado()) return null;
  return (
    <div className="hoje-recado">
      <p>{t.ciclo.oferta}</p>
      <div className="botoes">
        <Button className="botao" onPress={() => ligarCiclo(true)}>{t.ciclo.ofertaSim}</Button>
        <Button className="texto-botao" onPress={() => { ligarCiclo(false); recado(t.ciclo.ofertaDepois); }}>{t.ciclo.ofertaNao}</Button>
      </div>
    </div>
  );
}
