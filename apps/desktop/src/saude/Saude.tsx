import { useEffect, useState, type ReactNode } from "react";
import { Button, Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { chaveDia } from "../agenda/datas";
import { api, type AvisoSaude, type Remedio } from "../api";
import { Aviso } from "../componentes/Campo";
import { pegarPedido } from "../app/abrirDepois";
import { Cabeca } from "../app/Cabeca";
import { Astro } from "../app/secoes";
import { useLoja } from "../valores";
import { Confirmar, Janela } from "../componentes/Janela";
import { avisarMudanca, useMudancas } from "../dados";
import { Heart, Pencil, Pause, Pill, Play, Plus, Trash2 } from "../icones";
import { textos } from "../textos/pt-BR";
import { FormRemedio, novoRemedio } from "./FormRemedio";
import { AbaHoje } from "./AbaHoje";
import { AbaHistorico } from "./HistoricoSaude";
import { AbaCiclo } from "./AbaCiclo";
import { AbaConsultas } from "./AbaConsultas";
import { AbaExames } from "./Exames";
import { lojaCiclo } from "./ligarCiclo";
import { JanelaResumoConsulta } from "./ResumoConsulta";

const t = textos.saude;
const fmtData = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

const ABAS = ["hoje", "remedios", "exames", "ciclo", "consultas", "energia", "historico"] as const;
export type AbaSaude = (typeof ABAS)[number];
const CHAVE_ABA = "orbita.saude.aba";
/** Nomes de antes: Profissionais e Planos agora são uma aba só. */
const ANTIGAS: Record<string, AbaSaude> = { profissionais: "consultas", planos: "consultas" };

function lerAba(): AbaSaude {
  try {
    const v = localStorage.getItem(CHAVE_ABA) ?? "";
    return ABAS.find((a) => a === v) ?? ANTIGAS[v] ?? "hoje";
  } catch {
    return "hoje";
  }
}

export { CartaoRemediosHoje } from "./RemediosHoje";

export function PaginaSaude({ aoAbrirPlanoDeCrise, abaPedida, energia, profissionais }: {
  aoAbrirPlanoDeCrise: () => void;
  /** Abrir direto numa aba (quem veio de "Energia" ou de "Cuidado"). */
  abaPedida?: AbaSaude;
  /** As telas de Energia e de Cuidado, que agora moram aqui dentro. */
  energia: ReactNode; profissionais: ReactNode;
}) {
  const [aba, setAbaEstado] = useState<AbaSaude>(() => abaPedida ?? ABAS.find((a) => a === pegarPedido("abaSaude")) ?? lerAba());
  const [consulta, setConsulta] = useState(false);
  const comCiclo = !!useLoja(lojaCiclo).ligado;
  // A preferência do ciclo chega do cofre logo depois da tela: até lá, a aba guardada espera em "Hoje".
  const atual = aba === "ciclo" && !comCiclo ? "hoje" : aba;

  const setAba = (a: AbaSaude) => {
    setAbaEstado(a);
    try {
      localStorage.setItem(CHAVE_ABA, a);
    } catch {
      // Sem armazenamento: só não lembra a aba na próxima vez.
    }
  };
  const abas = ABAS.filter((a) => a !== "ciclo" || comCiclo);

  return (
    <div className="pagina saude-pagina com-manchas">
      <Cabeca titulo={t.titulo} intro={t.intro}>
        <Button className="botao" onPress={() => setConsulta(true)}>{t.resumo.titulo}</Button>
      </Cabeca>

      <Tabs className="saude-tabs" selectedKey={atual} onSelectionChange={(k) => setAba(k as AbaSaude)}>
        <TabList className="abas" aria-label={t.abas.rotulo} items={abas.map((id) => ({ id }))}>
          {({ id }) => <Tab id={id} className="aba">{t.abas[id]}</Tab>}
        </TabList>
        <TabPanel id="hoje" className="saude-painel largo"><AbaHoje aoIrPara={setAba} /></TabPanel>
        <TabPanel id="remedios" className="saude-painel"><AbaRemedios /></TabPanel>
        <TabPanel id="exames" className="saude-painel largo"><AbaExames /></TabPanel>
        <TabPanel id="ciclo" className="saude-painel"><AbaCiclo /></TabPanel>
        <TabPanel id="consultas" className="saude-painel"><AbaConsultas profissionais={profissionais} aoAbrirPlanoDeCrise={aoAbrirPlanoDeCrise} /></TabPanel>
        <TabPanel id="energia" className="saude-painel saude-embutida">{energia}</TabPanel>
        <TabPanel id="historico" className="saude-painel"><AbaHistorico /></TabPanel>
      </Tabs>
      <JanelaResumoConsulta aberta={consulta} aoFechar={() => setConsulta(false)} />
    </div>
  );
}

/** Aba "Remédios": a lista, o estoque, a receita e os avisos calmos. */
function AbaRemedios() {
  const [remedios, setRemedios] = useState<Remedio[]>([]);
  const [alertas, setAlertas] = useState<AvisoSaude[]>([]);
  const [editando, setEditando] = useState<Remedio | null>(null);
  const [excluindo, setExcluindo] = useState<Remedio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const mudancas = useMudancas();
  const hoje = chaveDia(new Date());

  useEffect(() => {
    api.listarRemedios().then(setRemedios, (e) => setErro(e instanceof Error ? e.message : String(e)));
    api.alertasSaude(hoje).then(setAlertas, () => {});
  }, [hoje, mudancas]);

  const pausar = async (r: Remedio, pausado: boolean) => {
    await api.pausarRemedio(r.id, pausado);
    avisarMudanca();
  };

  const excluir = async () => {
    if (!excluindo) return;
    await api.excluirRemedio(excluindo.id);
    setExcluindo(null);
    avisarMudanca();
  };

  return (
    <>
      {alertas.length > 0 && (
        <section className="cartao saude-cartao saude-avisos" aria-labelledby="avisos-saude">
          <h2 id="avisos-saude">{t.alertas}</h2>
          <ul className="lista-simples sem-marcador">
            {alertas.map((a, i) => (
              <li key={`${a.remedioId}|${a.tipo}|${i}`}>
                {a.tipo === "estoque" ? t.alertaEstoque(a.nome, a.quanto) : t.alertaReceita(a.nome, a.quanto)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cartao saude-cartao" aria-labelledby="seus-remedios">
        <div className="linha-ajuste">
          <h2 id="seus-remedios">{t.seusRemedios}</h2>
          <Button className="botao principal" onPress={() => setEditando(novoRemedio())}>
            <Plus aria-hidden="true" size="1.1em" /> {t.adicionar}
          </Button>
        </div>
        {remedios.length === 0 ? (
          <div className="saude-vazio">
            <p>{t.semRemedios}</p>
            <p className="texto-suave">{t.semRemediosAjuda}</p>
          </div>
        ) : (
          <ul className="lista-simples sem-marcador saude-remedios">
            {remedios.map((r) => (
              <li key={r.id} className={r.estado === "pausado" ? "saude-remedio esmaecido" : "saude-remedio"}>
                <div className="linha-ajuste">
                  <span className="saude-remedio-nome">
                    <Astro secao="saude" icone={Pill} pequeno />
                    <span className="quebra">
                      <strong>{r.nome}</strong>
                      {r.estado === "pausado" && <span className="etiqueta-estado peso">{t.pausado}</span>}
                    </span>
                  </span>
                  <span className="linha-ajuste">
                    <Button className="botao-icone" onPress={() => setEditando(r)} aria-label={`${t.editar}: ${r.nome}`}>
                      <Pencil aria-hidden="true" size="1.1em" />
                    </Button>
                    <Button
                      className="botao-icone"
                      onPress={() => void pausar(r, r.estado !== "pausado")}
                      aria-label={`${r.estado === "pausado" ? t.retomar : t.pausar}: ${r.nome}`}
                    >
                      {r.estado === "pausado" ? <Play aria-hidden="true" size="1.1em" /> : <Pause aria-hidden="true" size="1.1em" />}
                    </Button>
                    <Button className="botao-icone" onPress={() => setExcluindo(r)} aria-label={`${t.excluir}: ${r.nome}`}>
                      <Trash2 aria-hidden="true" size="1.1em" />
                    </Button>
                  </span>
                </div>
                <dl className="saude-ficha">
                  <div><dt>{t.ficha.dose}</dt><dd>{r.dose || "—"}</dd></div>
                  <div><dt>{t.ficha.horarios}</dt><dd>{r.horarios.length ? r.horarios.join(", ") : t.ficha.semHorario}</dd></div>
                  <div><dt>{t.ficha.estoque}</dt><dd>{r.estoque !== null ? t.estoqueRestante(r.estoque) : t.semEstoque}</dd></div>
                  <div><dt>{t.ficha.receita}</dt><dd>{r.receita ? fmtData.format(new Date(`${r.receita}T00:00:00`)) : t.ficha.semReceita}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Aviso>{erro}</Aviso>

      <Janela
        titulo={editando && editando.id ? t.form.editarTitulo : t.form.novo}
        aberta={editando !== null}
        aoFechar={() => setEditando(null)}
      >
        {editando && (
          <FormRemedio key={editando.id || "novo"} inicial={editando} aoFechar={() => setEditando(null)} />
        )}
      </Janela>

      <Confirmar
        titulo={t.excluir}
        texto={excluindo ? t.confirmarExcluir(excluindo.nome) : ""}
        confirmar={t.excluir}
        aberta={excluindo !== null}
        aoCancelar={() => setExcluindo(null)}
        aoConfirmar={() => void excluir()}
      />
    </>
  );
}

/** Ícone da seção (usado na barra lateral). */
export const IconeSaude = Heart;
