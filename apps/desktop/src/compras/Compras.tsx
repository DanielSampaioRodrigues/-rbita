import { useEffect, useRef, useState } from "react";
import { Button, Form } from "react-aria-components";
import { api } from "../api";
import { Cabeca } from "../app/Cabeca";
import { useRecado } from "../app/Recado";
import { Visto } from "../app/secoes";
import { Campo } from "../componentes/Campo";
import { Janela } from "../componentes/Janela";
import { avisarMudanca } from "../dados";
import { useFichas } from "../fichas";
import { useParado } from "../hoje/RodaDoDia";
import { Pencil } from "../icones";
import { textos } from "../textos/pt-BR";
import { deSempre, jaPegas, limparPegas, listaEmTexto, naLista, porNaLista, SECOES_DE_COMPRA, secoesDe, type Compra, type DadosCompra } from "./lista";

const t = textos.compras;
/** O tempo de a tinta riscar o nome e a pessoa ver que marcou, antes de ir para "Já peguei". */
const RISCO_MS = 620;

export function PaginaCompras() {
  const recado = useRecado();
  const parado = useParado();
  const compras = useFichas<DadosCompra>("compra");
  const [novo, setNovo] = useState("");
  const [mudando, setMudando] = useState<Compra | null>(null);
  // O que acabou de ser marcado fica no lugar até a tinta terminar.
  const [riscando, setRiscando] = useState<Set<string>>(new Set());
  const relogios = useRef<number[]>([]);
  useEffect(() => () => relogios.current.forEach((r) => clearTimeout(r)), []);
  if (!compras) return null;

  const emVista = compras.map((c) => (riscando.has(c.id) ? { ...c, estado: "pegar" } : c));
  const lista = naLista(emVista), pegas = jaPegas(emVista), sempre = deSempre(compras);

  const tentar = async (fazer: () => Promise<unknown>) => {
    try { await fazer(); avisarMudanca(); } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };
  const por = (texto: string) => tentar(async () => {
    const r = await porNaLista(texto);
    recado(r.postos.length ? t.postos(r.postos) : t.jaEsta(r.jaEstavam));
  });
  const pegar = (c: Compra) => {
    if (riscando.has(c.id)) return;
    if (!parado) {
      setRiscando((s) => new Set(s).add(c.id));
      relogios.current.push(window.setTimeout(() => setRiscando((s) => { const n = new Set(s); n.delete(c.id); return n; }), RISCO_MS));
    }
    void tentar(() => api.salvarFicha({ ...c, estado: "peguei" }));
  };
  const copiar = () => tentar(async () => { await navigator.clipboard.writeText(listaEmTexto(compras)); recado(t.copiada); });

  const linha = (c: Compra, feita: boolean) => {
    const indo = riscando.has(c.id);
    return (
      <li key={c.id} className={`linha compra${feita || indo ? " feito" : ""}${indo ? " riscando" : ""}`}>
        <button type="button" className="abre" aria-pressed={feita || indo} aria-label={feita ? t.devolver(c.titulo) : t.pegar(c.titulo)}
          onClick={() => (feita ? void tentar(() => api.salvarFicha({ ...c, estado: "pegar" })) : pegar(c))}>
          <Visto />
          <span className="linha-txt"><span className="linha-nome">{c.titulo}</span>{c.notas && <small>{c.notas}</small>}</span>
        </button>
        {!feita && <Button className="botao-icone discreto" aria-label={t.mudar(c.titulo)} onPress={() => setMudando(c)}><Pencil aria-hidden="true" size="1.05em" /></Button>}
      </li>
    );
  };

  return (
    <div className="pagina pagina-compras com-manchas">
      <Cabeca titulo={textos.secoes.compras} intro={t.intro}>
        {lista.length > 0 && <Button className="texto-botao" onPress={() => void copiar()}>{t.copiar}</Button>}
      </Cabeca>

      <Form className="compras-novo" onSubmit={(e) => { e.preventDefault(); if (novo.trim()) void por(novo).then(() => setNovo("")); }}>
        <input className="entrada-texto sozinha" value={novo} onChange={(e) => setNovo(e.target.value)} placeholder={t.exemplo} aria-label={t.campo} autoComplete="off" />
        <Button className="botao principal" type="submit" isDisabled={!novo.trim()}>{t.por}</Button>
      </Form>

      <div className="dois">
        <div className="coluna">
          {lista.length === 0 && <p className="texto-suave">{t.vazia}</p>}
          {secoesDe(lista).map((s) => (
            <section key={s} className="bloco" aria-label={s}>
              <h2>{s}</h2>
              <ul className="lista-simples sem-marcador">{lista.filter((c) => c.dados.secao === s).map((c) => linha(c, false))}</ul>
            </section>
          ))}
        </div>
        {(sempre.length > 0 || pegas.length > 0) && (
          <div className="coluna">
            {sempre.length > 0 && (
              <section className="bloco folgado" aria-labelledby="compras-sempre">
                <h2 id="compras-sempre">{t.deSempre}</h2>
                <div className="escolhas">{sempre.map((c) => <Button key={c.id} className="escolha" onPress={() => void por(c.titulo)} aria-label={t.porNome(c.titulo)}>{c.titulo}</Button>)}</div>
              </section>
            )}
            {pegas.length > 0 && (
              <section className="bloco" aria-labelledby="compras-pegas">
                <div className="bloco-topo"><h2 id="compras-pegas">{t.jaPeguei}</h2><Button className="texto-botao" onPress={() => void tentar(() => limparPegas(compras))}>{t.limpar}</Button></div>
                <ul className="lista-simples sem-marcador">{pegas.map((c) => linha(c, true))}</ul>
              </section>
            )}
          </div>
        )}
      </div>

      <Janela titulo={mudando ? t.mudar(mudando.titulo) : ""} aberta={!!mudando} aoFechar={() => setMudando(null)}>
        {mudando && <FormCompra compra={mudando} secoes={[...new Set([...SECOES_DE_COMPRA, ...secoesDe(compras)])]} aoFechar={() => setMudando(null)} tentar={tentar} />}
      </Janela>
    </div>
  );
}

function FormCompra({ compra, secoes, aoFechar, tentar }: { compra: Compra; secoes: string[]; aoFechar: () => void; tentar: (f: () => Promise<unknown>) => Promise<void> }) {
  const [nome, setNome] = useState(compra.titulo);
  const [notas, setNotas] = useState(compra.notas);
  const [secao, setSecao] = useState(compra.dados.secao);
  const [outra, setOutra] = useState("");
  const guardar = async () => {
    await tentar(() => api.salvarFicha({ ...compra, titulo: nome, notas, dados: { ...compra.dados, secao: outra.trim() || secao } }));
    aoFechar();
  };
  return (
    <Form className="formulario" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) void guardar(); }}>
      <Campo rotulo={t.form.nome} valor={nome} aoMudar={setNome} maximo={80} semDitado autoFocus />
      <Campo rotulo={t.form.detalhe} valor={notas} aoMudar={setNotas} maximo={120} semDitado descricao={t.form.detalheAjuda} />
      <div className="campo" role="group" aria-label={t.form.onde}>
        <span className="campo-rotulo">{t.form.onde}</span>
        <div className="escolhas">{secoes.map((s) => <Button key={s} className="escolha" aria-pressed={!outra.trim() && s === secao} onPress={() => { setSecao(s); setOutra(""); }}>{s}</Button>)}</div>
      </div>
      <Campo rotulo={t.form.outra} valor={outra} aoMudar={setOutra} maximo={40} semDitado descricao={t.form.outraAjuda} />
      <div className="janela-acoes">
        <Button className="texto-botao separado" onPress={() => void tentar(() => api.excluirFicha(compra.id)).then(aoFechar)}>{t.form.tirar}</Button>
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" type="submit" isDisabled={!nome.trim()}>{textos.comum.salvar}</Button>
      </div>
    </Form>
  );
}
