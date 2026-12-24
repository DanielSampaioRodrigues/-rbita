import { PenLine } from "../icones";
import { useEffect, useState } from "react";
import { Button, Checkbox } from "react-aria-components";
import { LinhaOcorrencia } from "../agenda/Agenda";
import { chaveDia, expandir, inicioDoDia, somarDias, type Ocorrencia } from "../agenda/datas";
import { api, type Atividade, type Basico, type DoseDoDia, type Materia, type TarefaSugerida } from "../api";
import { estudosLeves } from "./estudoLeve";
import { Marca } from "../app/Marca";
import { Interruptor } from "../componentes/Interruptor";
import { avisarMudanca, useMudancas } from "../dados";
import { usePreferencias } from "../estado";
import { useFichas } from "../fichas";
import { abertas, feita, type DadosFazer, type Fazer } from "../hoje/listaFazer";
import { textos } from "../textos/pt-BR";
import { SugestaoReposicao } from "./Contas";
import { KitSensorial } from "./Kit";
import { EnergiaAgora } from "./EnergiaAgora";
import { acompanharBasico, basicosSemRemedio, rotuloDaDose } from "./remedios";

const t = textos.baixaEnergia;

function Caixa({ marcada, aoMudar, rotulo }: { marcada: boolean; aoMudar: (v: boolean) => void; rotulo: string }) {
  return (
    <Checkbox className="caixa" isSelected={marcada} onChange={aoMudar}>
      <span className="caixa-quadrado" aria-hidden="true">
        <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      </span>
      <span className={marcada ? "tarefa-titulo feita" : "tarefa-titulo"}>{rotulo}</span>
    </Checkbox>
  );
}

/** Tela inteira só com o essencial. Sem barra lateral, sem números, sem cobrança. */
export function BaixaEnergia({ aoSair, aoCapturar }: { aoSair: () => void; aoCapturar: () => void }) {
  const [basicos, setBasicos] = useState<Basico[]>([]);
  const [doses, setDoses] = useState<DoseDoDia[]>([]);
  const [tarefas, setTarefas] = useState<TarefaSugerida[]>([]);
  const [estudos, setEstudos] = useState<Atividade[]>([]);
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [indice, setIndice] = useState(0);
  const [hoje, setHoje] = useState<Ocorrencia[]>([]);
  const fazer = useFichas<DadosFazer>("fazer");
  const mudancas = useMudancas();
  const { prefs, mudar } = usePreferencias();
  const dia = chaveDia(new Date());

  useEffect(() => {
    api.basicosDoDia(dia).then(setBasicos, () => {});
    api.dosesDoDia(dia).then(setDoses, () => {});
    api.tarefasSugeridas().then(setTarefas, () => {});
    // Estudo leve (dever, leitura, trabalho ou entrega chegando) também vale como "uma tarefa".
    api.listarAtividades().then((as) => setEstudos(estudosLeves(as, dia)), () => {});
    api.listarMaterias().then(setMaterias, () => {});
    const de = inicioDoDia(new Date());
    const ate = somarDias(de, 1);
    api.listarEventos(de.getTime(), ate.getTime()).then((es) => setHoje(expandir(es, de, ate)), () => {});
  }, [dia, mudancas]);

  // Uma lista só, revezando: primeiro a lista do Hoje, que a pessoa mesma escreveu, depois projetos e estudos leves.
  type Opcao = { tipo: "fazer"; f: Fazer } | { tipo: "tarefa"; t: TarefaSugerida } | { tipo: "estudo"; a: Atividade };
  const opcoes: Opcao[] = [...abertas(fazer ?? []).map((f): Opcao => ({ tipo: "fazer", f })), ...tarefas.map((t): Opcao => ({ tipo: "tarefa", t })), ...estudos.map((a): Opcao => ({ tipo: "estudo", a }))];
  const opcao = opcoes.length ? opcoes[indice % opcoes.length] : null;
  const solta = opcao?.tipo === "fazer" ? opcao.f : null;
  const tarefa = opcao?.tipo === "tarefa" ? opcao.t : null;
  const estudo = opcao?.tipo === "estudo" ? opcao.a : null;

  // A dose marcada aqui é a mesma da Saúde. O básico "Tomar o remédio" (que
  // aparece no Início e na Energia) acompanha: fica feito quando todas foram tomadas.
  const marcarDose = async (d: DoseDoDia, tomada: boolean) => {
    await api.marcarDose(d.remedioId, d.horario, dia, tomada);
    const novas = doses.map((x) => (x.remedioId === d.remedioId && x.horario === d.horario ? { ...x, tomada } : x));
    setDoses(novas);
    await acompanharBasico(dia, novas);
    avisarMudanca();
  };

  return (
    <div className="baixa-energia">
      <header className="acesso-topo">
        <div className="lateral-marca">
          <Marca />
          <span>{textos.app.nome}</span>
        </div>
        <Interruptor compacto rotulo={textos.moldura.baixoEstimulo} ligado={prefs.baixoEstimulo} aoMudar={(baixoEstimulo) => mudar({ baixoEstimulo })} />
      </header>
      <main className="baixa-energia-conteudo">
        <h1>{t.titulo}</h1>
        <p className="pagina-intro">{t.texto}</p>

        <section className="cartao">
          <h2>{t.basicos}</h2>
          <ul className="tarefas">
            {doses.map((d) => (
              <li key={`${d.remedioId}|${d.horario}`} className="tarefa-linha">
                <Caixa
                  marcada={d.tomada}
                  rotulo={t.tomar(rotuloDaDose(d))}
                  aoMudar={(tomada) => void marcarDose(d, tomada)}
                />
              </li>
            ))}
            {basicosSemRemedio(basicos, doses).map((b) => (
              <li key={b.texto} className="tarefa-linha">
                <Caixa
                  marcada={b.feito}
                  rotulo={b.texto}
                  aoMudar={async (feito) => {
                    await api.marcarBasico(dia, b.texto, feito);
                    setBasicos((bs) => bs.map((x) => (x.texto === b.texto ? { ...x, feito } : x)));
                  }}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="cartao">
          <h2>{t.umaTarefa}</h2>
          {opcao ? (
            <>
              <div className="tarefa-linha">
                {solta ? (
                  <Caixa key={solta.id} marcada={false} rotulo={solta.titulo} aoMudar={async () => { await api.salvarFicha(feita(solta)); avisarMudanca(); }} />
                ) : tarefa ? (
                  <Caixa
                    marcada={false}
                    rotulo={tarefa.titulo}
                    aoMudar={async () => {
                      await api.mudarEstadoTarefa(tarefa.id, "feita");
                      avisarMudanca();
                    }}
                  />
                ) : estudo && (
                  <Caixa
                    marcada={false}
                    rotulo={estudo.titulo}
                    aoMudar={async () => {
                      await api.marcarAtividade(estudo.id, true);
                      setEstudos((es) => es.filter((x) => x.id !== estudo.id));
                      avisarMudanca();
                    }}
                  />
                )}
              </div>
              <p className="texto-suave pequeno">{solta ? textos.fazer.daLista : tarefa ? t.deProjeto(tarefa.projeto) : estudo ? t.deEstudos(materias.find((m) => m.id === estudo.materiaId)?.nome ?? "", estudo.data) : ""}</p>
              {opcoes.length > 1 && (
                <div className="botoes">
                  <Button className="botao" onPress={() => setIndice((i) => i + 1)}>{t.outra}</Button>
                </div>
              )}
            </>
          ) : (
            <p className="texto-suave">{t.nenhumaTarefa}</p>
          )}
        </section>

        <SugestaoReposicao comTitulo />

        <KitSensorial compacto />

        {hoje.length > 0 && (
          <section className="cartao">
            <h2>{t.hoje}</h2>
            <ul className="lista-ocorrencias">
              {hoje.map((o) => (
                <li key={o.evento.id + o.dia}>
                  <LinhaOcorrencia o={o} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="cartao">
          <EnergiaAgora esquerda comHora />
        </section>

        <div className="botoes">
          <Button className="botao" onPress={aoCapturar}>
            <PenLine aria-hidden="true" size="1.1em" /> {textos.moldura.capturar}
          </Button>
          <Button className="botao principal" onPress={aoSair}>{t.sair}</Button>
        </div>
      </main>
    </div>
  );
}
