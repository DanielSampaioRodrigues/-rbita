import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Form } from "react-aria-components";
import { chaveDia, dataCurta, dataLonga } from "../agenda/datas";
import { acertarComAgenda, porNaAgenda } from "../agenda/fichaNaAgenda";
import { api } from "../api";
import { useRecado } from "../app/Recado";
import { anexarNovos, Arquivos } from "../componentes/Arquivos";
import { Aviso, Campo } from "../componentes/Campo";
import { CampoData } from "../componentes/CampoData";
import { Interruptor } from "../componentes/Interruptor";
import { Confirmar, Janela } from "../componentes/Janela";
import { Segmentado } from "../componentes/Segmentado";
import { avisarMudanca, useMudancas } from "../dados";
import { novaFicha, useFichas } from "../fichas";
import { textos } from "../textos/pt-BR";
import { guardados, marcados, vacinasEmOrdem, type DadosExame, type DadosVacina, type EstadoExame, type Exame, type Vacina } from "./listaExames";

const t = textos.saude.exames;
const tf = t.form;

const exameNovo = (): Exame => novaFicha<DadosExame>("exame", "", { data: "", hora: "", preparo: "", eventoId: null }, { estado: "marcado" });
const vacinaNova = (): Vacina => novaFicha<DadosVacina>("vacina", "", { tomada: "", data: "", hora: "", eventoId: null });

/** Aba "Exames": os marcados e as vacinas de um lado, os guardados (com o resultado) do outro. */
export function AbaExames() {
  const exames = useFichas<DadosExame>("exame");
  const vacinas = useFichas<DadosVacina>("vacina");
  const arquivos = useQuantosArquivos(exames);
  const [exame, setExame] = useState<Exame | null>(null);
  const [vacina, setVacina] = useState<Vacina | null>(null);
  const recado = useRecado();
  const hoje = chaveDia(new Date());

  // Quem mudou o compromisso na Agenda vê a data certa aqui.
  useEffect(() => {
    if (!exames || !vacinas) return;
    void Promise.all([acertarComAgenda(exames), acertarComAgenda(vacinas)]).then(([a, b]) => { if (a + b) avisarMudanca(); }, () => {});
  }, [exames, vacinas]);

  if (!exames || !vacinas) return null;

  const jaFiz = async (e: Exame) => {
    try {
      await api.salvarFicha({ ...e, estado: "esperando" });
      avisarMudanca();
      recado(t.feito(e.titulo));
    } catch (err) { recado(err instanceof Error ? err.message : String(err)); }
  };

  const linha = (key: string, data: string, nome: string, detalhe: string, abrir: () => void, extra?: React.ReactNode) => (
    <li key={key} className="linha compra">
      <button type="button" className="abre" onClick={abrir} aria-label={[t.editar(nome), data && dataLonga(data, hoje), detalhe].filter(Boolean).join(". ")}>
        <span className="linha-hora data">{data ? dataCurta(data, hoje) : ""}</span>
        <span className="linha-txt"><span className="linha-nome">{nome}</span>{detalhe && <small>{detalhe}</small>}</span>
      </button>
      {extra}
    </li>
  );

  const deVacina = (v: Vacina) => {
    const { data, tomada } = v.dados;
    if (!data) return linha(v.id, tomada, v.titulo, tomada ? t.tomada : v.notas, () => setVacina(v));
    const det = data < hoje ? t.dosePassou(dataLonga(data, hoje)) : t.proximaDose;
    return linha(v.id, data, v.titulo, [det, tomada && t.ultimaEm(dataLonga(tomada, hoje))].filter(Boolean).join(", "), () => setVacina(v));
  };

  return (
    <>
      <div className="botoes">
        <Button className="botao principal" onPress={() => setExame(exameNovo())}>{t.adicionar}</Button>
        <Button className="botao" onPress={() => setVacina(vacinaNova())}>{t.adicionarVacina}</Button>
      </div>
      <div className="dois">
        <div className="coluna">
          <section className="bloco" aria-labelledby="exames-marcados">
            <h2 id="exames-marcados">{t.marcados}</h2>
            {marcados(exames).length === 0 ? <p className="linha vazia">{t.semMarcados}</p> : (
              <ul className="lista-simples sem-marcador">
                {marcados(exames).map((e) => {
                  const { data, hora, preparo } = e.dados, passou = !!data && data < hoje;
                  const det = passou ? t.jaPassou : [!data && t.semData, hora && t.as(hora), preparo].filter(Boolean).join(", ");
                  return linha(e.id, data, e.titulo, det, () => setExame(e),
                    passou || data === hoje ? <Button className="botao pequeno" onPress={() => void jaFiz(e)} aria-label={t.jaFizNome(e.titulo)}>{t.jaFiz}</Button> : undefined);
                })}
              </ul>
            )}
          </section>
          <section className="bloco" aria-labelledby="exames-vacinas">
            <h2 id="exames-vacinas">{t.vacinas}</h2>
            {vacinas.length === 0 ? <p className="linha vazia">{t.semVacinas}</p> : <ul className="lista-simples sem-marcador">{vacinasEmOrdem(vacinas).map(deVacina)}</ul>}
          </section>
        </div>
        <section className="bloco" aria-labelledby="exames-guardados">
          <h2 id="exames-guardados">{t.guardados}</h2>
          {guardados(exames).length === 0 ? <p className="linha vazia">{t.semGuardados}</p> : (
            <ul className="lista-simples sem-marcador">
              {guardados(exames).map((e) => linha(e.id, e.dados.data, e.titulo,
                [e.estado === "esperando" && t.esperando, arquivos[e.id] && t.comArquivos(arquivos[e.id])].filter(Boolean).join(", ") || e.notas.split("\n")[0], () => setExame(e)))}
            </ul>
          )}
        </section>
      </div>

      <Janela titulo={exame?.id ? exame.titulo : tf.novo} aberta={!!exame} aoFechar={() => { setExame(null); avisarMudanca(); }}>
        {exame && <FormExame key={exame.id || "novo"} exame={exame} aoFechar={() => setExame(null)} />}
      </Janela>
      <Janela titulo={vacina?.id ? vacina.titulo : tf.novaVacina} aberta={!!vacina} aoFechar={() => { setVacina(null); avisarMudanca(); }}>
        {vacina && <FormVacina key={vacina.id || "nova"} vacina={vacina} aoFechar={() => setVacina(null)} />}
      </Janela>
    </>
  );
}

/** Quantos arquivos cada exame já feito tem. */
function useQuantosArquivos(exames: Exame[] | null): Record<string, number> {
  const [n, setN] = useState<Record<string, number>>({});
  const mudancas = useMudancas();
  const ids = useMemo(() => (exames ? guardados(exames).map((e) => e.id).join(",") : ""), [exames]);
  useEffect(() => {
    if (!ids) return;
    let vivo = true;
    void Promise.all(ids.split(",").map((id) => api.listarAnexos(id).then((l) => [id, l.length] as const, () => [id, 0] as const))).then((ps) => vivo && setN(Object.fromEntries(ps)));
    return () => { vivo = false; };
  }, [ids, mudancas]);
  return n;
}

/** Apagar, cancelar e salvar, com a pergunta antes de apagar. */
export function PeDaFicha({ nome, existe, podeSalvar, texto, aoApagar, aoFechar }: { nome: string; existe: boolean; podeSalvar: boolean; texto: string; aoApagar: () => Promise<void>; aoFechar: () => void }) {
  const [perguntando, setPerguntando] = useState(false);
  return (
    <div className="janela-acoes">
      {existe && <Button className="texto-botao separado" onPress={() => setPerguntando(true)}>{tf.apagar}</Button>}
      <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
      <Button className="botao principal" type="submit" isDisabled={!podeSalvar}>{textos.comum.salvar}</Button>
      <Confirmar titulo={tf.apagarTitulo(nome)} texto={texto} confirmar={tf.apagar} aberta={perguntando} aoCancelar={() => setPerguntando(false)} aoConfirmar={() => { setPerguntando(false); void aoApagar(); }} />
    </div>
  );
}

/** Roda uma gravação e mostra o erro, se houver, na própria janela. */
export function useGravar(aoFechar: () => void) {
  const [erro, setErro] = useState<string | null>(null);
  const gravar = async (f: () => Promise<unknown>) => {
    setErro(null);
    try { await f(); avisarMudanca(); aoFechar(); } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  };
  return { erro, gravar };
}

function FormExame({ exame, aoFechar }: { exame: Exame; aoFechar: () => void }) {
  const [nome, setNome] = useState(exame.titulo);
  const [estado, setEstado] = useState(exame.estado as EstadoExame);
  const [dados, setDados] = useState(exame.dados);
  const [notas, setNotas] = useState(exame.notas);
  const [naAgenda, setNaAgenda] = useState(!exame.id || !!exame.dados.eventoId || !exame.dados.data);
  const [novos, setNovos] = useState<string[]>([]);
  const { erro, gravar } = useGravar(aoFechar);
  const por = (p: Partial<DadosExame>) => setDados((d) => ({ ...d, ...p }));

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    void gravar(async () => {
      // O que já foi feito continua na Agenda do jeito que estava.
      const eventoId = estado === "marcado"
        ? await porNaAgenda(dados.eventoId, naAgenda ? { titulo: t.agenda.exame(nome.trim()), data: dados.data, hora: dados.hora, notas: dados.preparo.trim() ? t.agenda.preparo(dados.preparo.trim()) : "" } : null)
        : dados.eventoId ?? null;
      const salvo = await api.salvarFicha({ ...exame, titulo: nome, estado, notas, dados: { ...dados, preparo: dados.preparo.trim(), eventoId } });
      await anexarNovos(salvo.id, novos);
    });
  };

  return (
    <Form className="formulario" onSubmit={salvar}>
      <Campo rotulo={tf.nome} valor={nome} aoMudar={setNome} maximo={120} semDitado autoFocus={!exame.id} descricao={exame.id ? undefined : tf.nomeAjuda} />
      <Segmentado rotulo={tf.situacao} valor={estado} aoMudar={setEstado} opcoes={(["marcado", "esperando", "pronto"] as const).map((v) => ({ valor: v, nome: tf.estados[v] }))} />
      <div className="linha-campos">
        <CampoData rotulo={tf.data} tipo="date" valor={dados.data} aoMudar={(data) => por({ data })} />
        <CampoData rotulo={tf.hora} tipo="time" valor={dados.hora} aoMudar={(hora) => por({ hora })} />
      </div>
      {estado === "marcado" && (
        <>
          <Campo rotulo={tf.preparo} valor={dados.preparo} aoMudar={(preparo) => por({ preparo })} maximo={200} semDitado descricao={tf.preparoAjuda} />
          {dados.data && <Interruptor rotulo={tf.naAgenda} ligado={naAgenda} aoMudar={setNaAgenda} />}
        </>
      )}
      <Campo rotulo={tf.notas} valor={notas} aoMudar={setNotas} multilinha />
      <Arquivos id={exame.id} novos={novos} aoMudar={setNovos} />
      <Aviso>{erro}</Aviso>
      <PeDaFicha nome={exame.titulo} existe={!!exame.id} podeSalvar={!!nome.trim()} texto={tf.apagarTexto} aoFechar={aoFechar}
        aoApagar={() => gravar(async () => { await porNaAgenda(exame.dados.eventoId, null); await api.excluirFicha(exame.id); })} />
    </Form>
  );
}

function FormVacina({ vacina, aoFechar }: { vacina: Vacina; aoFechar: () => void }) {
  const [nome, setNome] = useState(vacina.titulo);
  const [dados, setDados] = useState(vacina.dados);
  const [notas, setNotas] = useState(vacina.notas);
  const [naAgenda, setNaAgenda] = useState(!vacina.id || !!vacina.dados.eventoId || !vacina.dados.data);
  const [novos, setNovos] = useState<string[]>([]);
  const { erro, gravar } = useGravar(aoFechar);
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    void gravar(async () => {
      const eventoId = await porNaAgenda(dados.eventoId, naAgenda ? { titulo: t.agenda.vacina(nome.trim()), data: dados.data, hora: dados.hora, notas: "" } : null);
      const salvo = await api.salvarFicha({ ...vacina, titulo: nome, notas, dados: { ...dados, eventoId } });
      await anexarNovos(salvo.id, novos);
    });
  };
  return (
    <Form className="formulario" onSubmit={salvar}>
      <Campo rotulo={tf.nomeVacina} valor={nome} aoMudar={setNome} maximo={120} semDitado autoFocus={!vacina.id} />
      <div className="linha-campos">
        <CampoData rotulo={tf.tomada} tipo="date" valor={dados.tomada} aoMudar={(tomada) => setDados((d) => ({ ...d, tomada }))} />
        <CampoData rotulo={tf.proxima} tipo="date" valor={dados.data} aoMudar={(data) => setDados((d) => ({ ...d, data }))} />
      </div>
      <p className="campo-ajuda">{tf.proximaAjuda}</p>
      {dados.data && <Interruptor rotulo={tf.naAgenda} ligado={naAgenda} aoMudar={setNaAgenda} />}
      <Campo rotulo={tf.notas} valor={notas} aoMudar={setNotas} multilinha />
      <Arquivos id={vacina.id} novos={novos} aoMudar={setNovos} />
      <Aviso>{erro}</Aviso>
      <PeDaFicha nome={vacina.titulo} existe={!!vacina.id} podeSalvar={!!nome.trim()} texto={tf.apagarTexto} aoFechar={aoFechar}
        aoApagar={() => gravar(async () => { await porNaAgenda(vacina.dados.eventoId, null); await api.excluirFicha(vacina.id); })} />
    </Form>
  );
}
