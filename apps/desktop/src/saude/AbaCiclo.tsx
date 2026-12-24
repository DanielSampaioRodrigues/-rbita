import { useEffect, useState, type FormEvent } from "react";
import { Button, Form } from "react-aria-components";
import { chaveDia, dataCurta, dataLonga, deChave, diasEntre, inicioDoDia, somarDias } from "../agenda/datas";
import { api, type RegistroSaude } from "../api";
import { useRecado } from "../app/Recado";
import { Aviso } from "../componentes/Campo";
import { CampoData } from "../componentes/CampoData";
import { Janela } from "../componentes/Janela";
import { avisarMudanca, useMudancas } from "../dados";
import { novaFicha, useFichas } from "../fichas";
import { Pencil } from "../icones";
import { textos } from "../textos/pt-BR";
import { contar, emOrdem, type Ciclo, type ContaDoCiclo, type DadosCiclo } from "./contaCiclo";
import { useGravar } from "../componentes/PeDaFicha";
import { JanelaComoEstou } from "./RegistroRapido";

const t = textos.saude.ciclo;
const fmtMes = new Intl.DateTimeFormat("pt-BR", { month: "long" });
const cicloNovo = (inicio: string): Ciclo => novaFicha<DadosCiclo>("ciclo", t.nome, { inicio });

/** "entre 7 e 12 de janeiro" ou "entre 29 de dezembro e 3 de janeiro". */
export function faixaEmPalavras(de: string, ate: string, hoje: string): string {
  const a = deChave(de), b = deChave(ate);
  return a.getMonth() === b.getMonth() ? t.faixaMesmoMes(a.getDate(), `${b.getDate()} de ${fmtMes.format(b)}`) : t.faixa(dataLonga(de, hoje), dataLonga(ate, hoje));
}

/** Os dias do ciclo em volta: os da menstruação, os outros e, com a cor do sol, o de hoje. */
function AnelDoCiclo({ conta }: { conta: ContaDoCiclo }) {
  const n = Math.max(conta.total, conta.dia);
  return (
    <div className="ciclo-anel">
      <svg viewBox="0 0 200 200" role="img" aria-label={t.rotuloAnel(conta.dia, conta.total)}>
        {Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2, dia = i + 1;
          const classe = dia === conta.dia ? "agora" : dia <= conta.sangra ? "veio" : "";
          return <circle key={dia} className={classe} cx={(100 + Math.cos(a) * 86).toFixed(1)} cy={(100 + Math.sin(a) * 86).toFixed(1)} r={classe === "agora" ? 7 : classe ? 5.5 : 2.2} />;
        })}
      </svg>
      <div className="ciclo-meio"><strong>{t.dia(conta.dia)}</strong><span className="texto-suave">{t.deUns(conta.total)}</span></div>
    </div>
  );
}

/** Aba "Ciclo", só para quem liga: em que dia está, quando deve vir e o que está sentindo. */
export function AbaCiclo() {
  const ciclos = useFichas<DadosCiclo>("ciclo");
  const [editando, setEditando] = useState<Ciclo | null>(null);
  const recado = useRecado();
  const hoje = chaveDia(new Date());
  if (!ciclos) return null;

  const conta = contar(ciclos, hoje);
  const ordem = emOrdem(ciclos, hoje);
  const ultimo = ordem[ordem.length - 1];
  const fazer = async (f: () => Promise<unknown>, dito: string) => {
    try { await f(); avisarMudanca(); recado(dito); } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };
  const comecou = () => (ordem.some((c) => c.dados.inicio === hoje) ? recado(t.jaTem) : void fazer(() => api.salvarFicha(cicloNovo(hoje)), t.marcado));

  return (
    <>
      {conta ? (
        <div className="ciclo">
          <AnelDoCiclo conta={conta} />
          <div className="coluna ciclo-lado">
            {conta.passou
              ? <p>{t.passou(faixaEmPalavras(conta.de, conta.ate, hoje))}</p>
              : <p>{t.deve} <strong>{faixaEmPalavras(conta.de, conta.ate, hoje)}</strong>. {t.base(conta.base)}</p>}
            <SintomasDeHoje />
            <div className="botoes">
              {/* Nos primeiros dias o que falta marcar é o fim; depois, o próximo começo. */}
              {conta.aberto && conta.dia <= 12
                ? <Button className="botao principal" onPress={() => void fazer(() => api.salvarFicha({ ...ultimo, dados: { ...ultimo.dados, fim: hoje } }), t.terminado)}>{t.terminou}</Button>
                : <Button className="botao principal" onPress={comecou}>{t.comecou}</Button>}
              <Button className="botao" onPress={() => setEditando(cicloNovo(""))}>{t.outroDia}</Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="coluna">
          <p>{t.comecar}</p>
          <div className="botoes">
            <Button className="botao principal" onPress={comecou}>{t.comecou}</Button>
            <Button className="botao" onPress={() => setEditando(cicloNovo(""))}>{t.outroDia}</Button>
          </div>
        </div>
      )}

      {ordem.length > 0 && (
        <section className="bloco ciclo-comecos" aria-labelledby="ciclo-comecos">
          <h2 id="ciclo-comecos">{t.comecos}</h2>
          <ul className="lista-simples sem-marcador">
            {[...ordem].reverse().slice(0, 12).map((c, i, l) => {
              const antes = l[i + 1] ?? ordem[ordem.length - 1 - i - 1];
              const det = [c.dados.fim && t.duracao(diasEntre(c.dados.inicio, c.dados.fim) + 1), antes && t.depois(diasEntre(antes.dados.inicio, c.dados.inicio))].filter(Boolean).join(", ");
              return (
                <li key={c.id} className="linha compra">
                  <button type="button" className="abre" onClick={() => setEditando(c)} aria-label={`${t.mudar(dataLonga(c.dados.inicio, hoje))}. ${det}`}>
                    <span className="linha-hora data">{dataCurta(c.dados.inicio, hoje)}</span>
                    <span className="linha-txt"><small>{det}</small></span>
                    <Pencil aria-hidden="true" size="1.05em" className="linha-seta" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p className="texto-suave">{t.semFertilidade}</p>

      <Janela titulo={editando?.id ? t.form.editar : t.form.novo} aberta={!!editando} aoFechar={() => setEditando(null)} pequena>
        {editando && <FormCiclo ciclo={editando} outros={ciclos.filter((c) => c.id !== editando.id)} hoje={hoje} aoFechar={() => setEditando(null)} />}
      </Janela>
    </>
  );
}

function FormCiclo({ ciclo, outros, hoje, aoFechar }: { ciclo: Ciclo; outros: Ciclo[]; hoje: string; aoFechar: () => void }) {
  const [inicio, setInicio] = useState(ciclo.dados.inicio);
  const [fim, setFim] = useState(ciclo.dados.fim ?? "");
  const [falta, setFalta] = useState<string | null>(null);
  const { erro, gravar } = useGravar(aoFechar);
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const problema = !inicio ? t.form.semInicio : inicio > hoje || fim > hoje ? t.form.futuro : fim && fim < inicio ? t.form.fimAntes : outros.some((c) => c.dados.inicio === inicio) ? t.jaTem : null;
    setFalta(problema);
    if (!problema) void gravar(() => api.salvarFicha({ ...ciclo, dados: { inicio, ...(fim ? { fim } : {}) } }));
  };
  return (
    <Form className="formulario" onSubmit={salvar}>
      <CampoData rotulo={t.form.inicio} tipo="date" valor={inicio} aoMudar={setInicio} />
      <CampoData rotulo={t.form.fim} tipo="date" valor={fim} aoMudar={setFim} />
      <Aviso>{falta ?? erro}</Aviso>
      <div className="janela-acoes">
        {ciclo.id && <Button className="texto-botao separado" onPress={() => void gravar(() => api.excluirFicha(ciclo.id))}>{t.form.apagar}</Button>}
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" type="submit">{textos.comum.salvar}</Button>
      </div>
    </Form>
  );
}

/** O que está sentindo hoje, num toque. Entra no mesmo registro de sintomas do resto da Saúde. */
function SintomasDeHoje() {
  const [registros, setRegistros] = useState<RegistroSaude[]>([]);
  const [outra, setOutra] = useState(false);
  const mudancas = useMudancas();
  const recado = useRecado();
  useEffect(() => {
    const de = inicioDoDia(new Date());
    api.listarRegistrosSaude(de.getTime(), somarDias(de, 1).getTime()).then((rs) => setRegistros(rs.filter((r) => r.tipo === "sintoma")), () => {});
  }, [mudancas]);
  const alternar = async (nome: string) => {
    const ja = registros.filter((r) => r.nota.trim() === nome);
    try {
      if (ja.length) await Promise.all(ja.map((r) => api.excluirRegistroSaude(r.id)));
      else await api.registrarSaude("sintoma", null, nome);
      avisarMudanca();
    } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <div className="bloco folgado" role="group" aria-label={t.hoje}>
      <div className="escolhas">
        {t.sintomas.map((s) => <Button key={s} className="escolha" aria-pressed={registros.some((r) => r.nota.trim() === s)} onPress={() => void alternar(s)}>{s}</Button>)}
        <Button className="texto-botao" onPress={() => setOutra(true)}>{t.outraCoisa}</Button>
      </div>
      <JanelaComoEstou aberta={outra} aoFechar={() => setOutra(false)} />
    </div>
  );
}
