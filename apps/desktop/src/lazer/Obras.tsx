import { useRef, useState, type FormEvent } from "react";
import { Button, Form } from "react-aria-components";
import { api } from "../api";
import { pegarPedido } from "../app/abrirDepois";
import { useRecado } from "../app/Recado";
import { Aviso, Campo } from "../componentes/Campo";
import { Janela } from "../componentes/Janela";
import { PeDaFicha, useGravar } from "../componentes/PeDaFicha";
import { Segmentado } from "../componentes/Segmentado";
import { avisarMudanca } from "../dados";
import { semAcento } from "../fichas";
import { textos } from "../textos/pt-BR";
import { corDe, CORES, ESPECIES, ESTADOS, mostrar, obraNova, sortear, type DadosObra, type EspecieObra, type EstadoObra, type Filtro, type Obra } from "./listaObras";

const t = textos.lazer;
const estadoDe = (o: Obra) => t.estados[o.dados.especie][o.estado as EstadoObra] ?? "";

/** "Ver, ouvir e ler": as capas do que a pessoa quer conhecer e do que já guardou. */
export function Obras({ obras }: { obras: Obra[] }) {
  const recado = useRecado();
  const [filtro, setFiltro] = useState<Filtro>("tudo");
  const [aberta, setAberta] = useState<Obra | null>(() => { const id = pegarPedido("obra"); return obras.find((o) => o.id === id) ?? null; });
  const [vez, setVez] = useState<string | null>(null);
  const grade = useRef<HTMLUListElement>(null);
  const lista = mostrar(obras, filtro);
  const podeEscolher = lista.some((o) => o.estado === "quero");

  const escolher = () => {
    const o = sortear(lista, vez);
    if (!o) return;
    setVez(o.id);
    recado(t.queTal(o.titulo));
    grade.current?.querySelector(`[data-obra="${CSS.escape(o.id)}"]`)?.scrollIntoView({ block: "nearest" });
  };
  const nova = () => setAberta(obraNova(filtro === "tudo" || filtro === "favoritos" ? "filme" : filtro));

  return (
    <>
      <div className="lazer-topo">
        {obras.length > 0 && (
          <Segmentado<Filtro> rotulo={t.filtro} rotuloOculto valor={filtro} aoMudar={(f) => { setFiltro(f); setVez(null); }}
            opcoes={[{ valor: "tudo", nome: t.filtros.tudo }, ...ESPECIES.map((e) => ({ valor: e, nome: t.especies[e] })), { valor: "favoritos", nome: t.filtros.favoritos }]} />
        )}
        <div className="botoes">
          {podeEscolher && <Button className="botao" onPress={escolher}>{vez ? t.escolheOutro : t.escolhe}</Button>}
          <Button className="botao principal" onPress={nova}>{t.adicionar}</Button>
        </div>
      </div>
      {lista.length === 0 ? <p className="texto-suave">{obras.length ? t.vazioFiltro : t.vazio}</p> : (
        <ul className="capas" ref={grade}>
          {lista.map((o) => {
            const embaixo = o.estado === "indo" && o.dados.parei ? o.dados.parei : o.dados.indicou ? t.indicacao(o.dados.indicou) : o.dados.quem;
            return (
              <li key={o.id} data-obra={o.id} className={o.id === vez ? "capa vez" : "capa"}>
                <button type="button" onClick={() => setAberta(o)} aria-label={[t.abrir(o.titulo), t.umaEspecie[o.dados.especie], estadoDe(o), embaixo].filter(Boolean).join(". ")}>
                  <span className={o.dados.especie === "disco" ? "capa-arte disco" : "capa-arte"} style={{ background: CORES[o.dados.cor] ?? CORES[corDe(o.titulo)] }}>
                    <b>{o.titulo}</b><span>{t.umaEspecie[o.dados.especie]}</span>
                  </span>
                  <small>{estadoDe(o)}{embaixo && <><br />{embaixo}</>}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Janela titulo={aberta?.titulo || t.form.novo} aberta={!!aberta} aoFechar={() => setAberta(null)}>
        {aberta && <FormObra key={aberta.id || "nova"} obra={aberta} aoFechar={() => setAberta(null)} />}
      </Janela>
    </>
  );
}

function FormObra({ obra, aoFechar }: { obra: Obra; aoFechar: () => void }) {
  const f = t.form;
  const recado = useRecado();
  const [nome, setNome] = useState(obra.titulo);
  const [estado, setEstado] = useState(obra.estado as EstadoObra);
  const [dados, setDados] = useState(obra.dados);
  const [notas, setNotas] = useState(obra.notas);
  const { erro, gravar } = useGravar(aoFechar);
  const por = (p: Partial<DadosObra>) => setDados((d) => ({ ...d, ...p }));
  const e = dados.especie, cor = dados.cor >= 0 ? dados.cor : corDe(nome);

  const salvar = (ev: FormEvent) => {
    ev.preventDefault();
    if (nome.trim()) void gravar(() => api.salvarFicha({ ...obra, titulo: nome, notas, estado, dados: { ...dados, quem: dados.quem.trim(), indicou: dados.indicou.trim(), parei: dados.parei.trim(), cor } }));
  };
  const paraLeitura = async () => {
    try {
      const ja = (await api.listarLivros()).some((l) => semAcento(l.titulo) === semAcento(nome));
      if (!ja) await api.salvarLivro({ id: "", titulo: nome.trim(), autor: dados.quem.trim(), status: "quero", ondeParei: "", impressoes: "", inicio: "", fim: "", formato: "", arquivoId: "", grupoId: "", cor: "", criadoEm: 0 });
      avisarMudanca();
      recado(ja ? f.jaNaLeitura(nome.trim()) : f.naLeitura(nome.trim()));
    } catch (err) { recado(err instanceof Error ? err.message : String(err)); }
  };

  return (
    <Form className="formulario" onSubmit={salvar}>
      <Segmentado<EspecieObra> rotulo={f.oQueE} valor={e} aoMudar={(especie) => por({ especie })} opcoes={ESPECIES.map((v) => ({ valor: v, nome: t.umaEspecie[v] }))} />
      <Campo rotulo={f.nome} valor={nome} aoMudar={setNome} maximo={160} semDitado autoFocus={!obra.id} />
      <Segmentado<EstadoObra> rotulo={f.estado} valor={estado} aoMudar={setEstado} opcoes={ESTADOS.map((v) => ({ valor: v, nome: t.estados[e][v] }))} />
      {estado === "indo" && <Campo rotulo={f.parei} valor={dados.parei} aoMudar={(parei) => por({ parei })} maximo={120} semDitado descricao={f.pareiAjuda[e]} />}
      <Campo rotulo={f.quem[e]} valor={dados.quem} aoMudar={(quem) => por({ quem })} maximo={120} semDitado />
      <Campo rotulo={f.indicou} valor={dados.indicou} aoMudar={(indicou) => por({ indicou })} maximo={60} semDitado />
      <Campo rotulo={f.notas} valor={notas} aoMudar={setNotas} multilinha />
      <div className="campo" role="group" aria-label={f.cor}>
        <span className="campo-rotulo">{f.cor}</span>
        <div className="capa-cores">{CORES.map((c, i) => <Button key={c} className="capa-cor" style={{ background: c }} aria-label={f.cores[i]} aria-pressed={i === cor} onPress={() => por({ cor: i })} />)}</div>
      </div>
      {e === "livro" && nome.trim() && <div><Button className="texto-botao" onPress={() => void paraLeitura()}>{f.paraLeitura}</Button></div>}
      <Aviso>{erro}</Aviso>
      <PeDaFicha nome={obra.titulo} existe={!!obra.id} podeSalvar={!!nome.trim()} texto={f.apagarTexto} aoFechar={aoFechar} aoApagar={() => gravar(() => api.excluirFicha(obra.id))} />
    </Form>
  );
}
