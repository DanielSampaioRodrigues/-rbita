import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { chaveDia, dataCurta, quandoFoi } from "../agenda/datas";
import { api, type Profissional } from "../api";
import { useMudancas } from "../dados";
import { textos } from "../textos/pt-BR";
import { diasAte, ordenarPorConsulta } from "../cuidado/consulta";
import { JanelaMarcarConsulta } from "../cuidado/MarcarConsulta";
import { PlanosSaude } from "./PlanoDeCrise";

const t = textos.saude;

/** Aba "Consultas": o que está marcado, uma página para cada profissional e os planos para os dias difíceis. */
export function AbaConsultas({ profissionais, aoAbrirPlanoDeCrise }: { profissionais: ReactNode; aoAbrirPlanoDeCrise: () => void }) {
  return (
    <>
      <ConsultasSaude />
      <div className="saude-embutida">{profissionais}</div>
      <section className="bloco folgado" aria-labelledby="plano-crise">
        <h2 id="plano-crise">{t.plano.titulo}</h2>
        <p className="texto-suave explica">{t.plano.intro}</p>
        <PlanosSaude semIntro />
        <p className="campo-ajuda explica">
          {t.plano.atalho}{" "}
          <Button className="link" onPress={aoAbrirPlanoDeCrise}>{t.plano.abrirJanela}</Button>
        </p>
      </section>
    </>
  );
}

/** As próximas consultas (dos profissionais da seção Cuidado) com o que perguntar. */
function ConsultasSaude() {
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [marcando, setMarcando] = useState(false);
  const [mudandoData, setMudandoData] = useState<Profissional | null>(null);
  const mudancas = useMudancas();
  const hoje = chaveDia(new Date());

  useEffect(() => {
    api.listarProfissionais().then(setProfissionais, () => {});
  }, [mudancas]);

  const proximas = useMemo(
    () => ordenarPorConsulta(profissionais, hoje).filter((p) => (diasAte(hoje, p.proximaConsulta) ?? -1) >= 0),
    [profissionais, hoje],
  );

  return (
    <section className="bloco" aria-labelledby="saude-consultas">
      <div className="bloco-topo">
        <h2 id="saude-consultas">{t.consultas.titulo}</h2>
        <Button className="botao" onPress={() => setMarcando(true)}>{t.consultas.marcar}</Button>
      </div>
      {proximas.length === 0 ? (
        <p className="linha vazia">{t.consultas.vazio}</p>
      ) : (
        <ul className="lista-simples sem-marcador">
          {proximas.map((p) => (
            <li key={p.id} className="linha">
              <span className="linha-hora data">{dataCurta(p.proximaConsulta, hoje)}</span>
              <span className="linha-txt"><span className="linha-nome">{p.nome}</span><small>{[p.especialidade, quandoFoi(p.proximaConsulta, hoje)].filter(Boolean).join(", ")}</small></span>
              <Button className="botao pequeno" onPress={() => setMudandoData(p)} aria-label={`${t.consultas.mudarData}: ${p.nome}`}>{t.consultas.mudarData}</Button>
            </li>
          ))}
        </ul>
      )}
      <JanelaMarcarConsulta aberta={marcando} aoFechar={() => setMarcando(false)} profissionais={profissionais} />
      <JanelaMarcarConsulta aberta={mudandoData !== null} aoFechar={() => setMudandoData(null)} fixo={mudandoData} />
    </section>
  );
}
