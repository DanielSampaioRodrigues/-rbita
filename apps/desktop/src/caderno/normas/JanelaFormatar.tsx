// Janela "Formatar o trabalho": a pessoa escolhe ABNT ou APA, diz se tem capa e o
// Órbita põe o texto inteiro na norma. Mostra o que mudou, o que falta e deixa voltar
// atrás. Embaixo, as regras usadas e o botão de procurar regras novas.
import type { Editor, JSONContent } from "@tiptap/core";
import { useEffect, useState } from "react";
import { Button } from "react-aria-components";
import { api } from "../../api";
import { Interruptor } from "../../componentes/Interruptor";
import { Janela } from "../../componentes/Janela";
import { Segmentado } from "../../componentes/Segmentado";
import { textos } from "../../textos/pt-BR";
import type { ConfigDocumento } from "../editor/estilos";
import { guardarNormas, procurarNormas, useNormas } from "./atualizar";
import { conferir, type Aviso } from "./conferir";
import { formatarNaNorma, naturezaPadrao, tituloDoDocumento, type ResumoFormatar } from "./formatar";
import { configDaNorma, eNorma, oQueMudou, regrasEmFrases, type IdNorma, type Mudanca, type PacoteNormas } from "./regras";
import { lerTrabalho, TRABALHO_VAZIO, type DadosTrabalho } from "./trabalho";

const t = textos.caderno.formatar;
/** O que costuma se repetir de um trabalho para o outro (nome, instituição...). */
const CHAVE_DADOS = "trabalho-dados";
const REPETE: (keyof DadosTrabalho)[] = ["instituicao", "curso", "autores", "orientador", "cidade"];

function Mudancas({ lista }: { lista: Mudanca[] }) {
  return (
    <ul className="formatar-lista">
      {lista.map((m) => <li key={m.nome}><strong>{m.nome}.</strong> {t.eraAgora(m.antes, m.depois)}</li>)}
    </ul>
  );
}

export function JanelaFormatar({ editor, aberta, aoFechar, config, aoConfig }: {
  editor: Editor; aberta: boolean; aoFechar: () => void; config: ConfigDocumento; aoConfig: (c: ConfigDocumento) => void;
}) {
  const normas = useNormas();
  const [id, setId] = useState<IdNorma>("abnt");
  const [capa, setCapa] = useState(true);
  const [sumario, setSumario] = useState(true);
  const [fonte, setFonte] = useState<"serifa" | "semSerifa">("serifa");
  const [d, setD] = useState<DadosTrabalho>(TRABALHO_VAZIO);
  const [feito, setFeito] = useState<{ resumo: ResumoFormatar; antes: { doc: JSONContent; config: ConfigDocumento }; mudar?: boolean } | null>(null);
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [busca, setBusca] = useState<{ fase: "nada" | "procurando" | "em-dia" | "erro" } | { fase: "nova"; pacote: PacoteNormas }>({ fase: "nada" });
  const regras = normas.normas[id];

  // Ao abrir: o que o documento já tem; se for novo, o que a pessoa usou da última vez.
  useEffect(() => {
    if (!aberta) return;
    setFeito(null); setBusca({ fase: "nada" });
    const norma = eNorma(config.conjunto) ? config.conjunto : "abnt";
    const doc = editor.getJSON();
    const jaFormatado = eNorma(config.conjunto) && !!config.regras;
    const temCapa = !!doc.content?.some((n) => n.type === "folhaInteira");
    setId(norma);
    setCapa(jaFormatado ? temCapa : true);
    setSumario(jaFormatado ? !!doc.content?.some((n) => n.type === "sumario") : normas.normas[norma].sumario);
    setFonte(config.fonteNorma ?? "serifa");
    setAvisos(jaFormatado ? conferir(doc, norma, config.regras ?? normas.normas[norma], config.trabalho ?? null) : null);
    if (config.trabalho) { setD(config.trabalho); return; }
    const inicio = { ...TRABALHO_VAZIO, titulo: tituloDoDocumento(doc), ano: String(new Date().getFullYear()) };
    setD(inicio);
    void api.lerValor(CHAVE_DADOS).then((v) => { const g = lerTrabalho(v); setD((x) => ({ ...x, ...Object.fromEntries(REPETE.filter((k) => !x[k]).map((k) => [k, g[k]])) })); }, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta]);

  const trocarNorma = (v: IdNorma) => { setId(v); setSumario(normas.normas[v].sumario); setAvisos(null); };
  const formatar = () => {
    const antes = feito?.antes ?? { doc: editor.getJSON(), config };
    const r = formatarNaNorma(editor.getJSON(), id, regras, { capa, sumario, trabalho: d });
    aoConfig({ ...configDaNorma(id, regras, config, fonte), ...(capa ? { trabalho: d } : {}) });
    editor.commands.setContent(r.doc, { emitUpdate: true });
    setFeito({ resumo: r.resumo, antes });
    setAvisos(conferir(editor.getJSON(), id, regras, capa ? d : null));
    if (capa) void api.gravarValor(CHAVE_DADOS, Object.fromEntries(REPETE.map((k) => [k, d[k]]))).catch(() => {});
  };
  const voltar = () => {
    if (!feito) return;
    aoConfig(feito.antes.config);
    editor.commands.setContent(feito.antes.doc, { emitUpdate: true });
    setFeito(null); setAvisos(null);
  };
  const procurar = async () => {
    setBusca({ fase: "procurando" });
    try { const p = await procurarNormas(); setBusca(p ? { fase: "nova", pacote: p } : { fase: "em-dia" }); } catch { setBusca({ fase: "erro" }); }
  };
  // O documento foi formatado com regras mais antigas que as de agora.
  const velhas = eNorma(config.conjunto) && config.regras && config.conjunto === id && config.regras.versao < regras.versao ? oQueMudou(config.regras, regras) : [];
  const campo = (k: keyof DadosTrabalho, exemplo?: string) => (
    <label className={k === "titulo" || k === "subtitulo" || k === "autores" ? "campo estilo-campo largo" : "campo estilo-campo"}>
      <span className="campo-rotulo">{id === "apa" && k === "orientador" ? t.campos.professor : t.campos[k]}</span>
      <input className="entrada-texto sozinha" value={d[k]} onChange={(e) => setD((x) => ({ ...x, [k]: e.target.value }))} placeholder={exemplo} />
    </label>
  );
  const mudou = feito ? t.mudou(regras.numerarTitulos, feito.resumo) : [];

  return (
    <Janela titulo={t.titulo} aberta={aberta} aoFechar={aoFechar} larga>
      <div className="estilo-janela formatar">
        {feito ? (
          <div className="formatar-aviso" role="status">
            <p>{t.pronto(regras.nome)}{mudou.length ? ` ${mudou.join(" ")}` : ""}</p>
            <div className="janela-acoes inicio">
              <Button className="botao principal" onPress={aoFechar} autoFocus>{t.verTexto}</Button>
              <Button className="botao" onPress={voltar}>{t.voltar}</Button>
              <Button className="botao" onPress={() => setFeito({ ...feito, mudar: true })}>{t.mudarDados}</Button>
            </div>
          </div>
        ) : null}
        {(!feito || feito.mudar) && <>
        <Segmentado rotulo={t.norma} rotuloOculto valor={id} aoMudar={trocarNorma} opcoes={[{ valor: "abnt", nome: "ABNT" }, { valor: "apa", nome: "APA" }]} />
        <Segmentado rotulo={t.oQue} valor={capa ? "capa" : "texto"} aoMudar={(v) => setCapa(v === "capa")} opcoes={[{ valor: "capa", nome: id === "apa" ? t.comPaginaTitulo : t.comCapa }, { valor: "texto", nome: t.soTexto }]} />
        {capa && (
          <div className="estilo-grade">
            {campo("titulo")}{campo("subtitulo")}{campo("autores", t.autoresExemplo)}{campo("instituicao")}{campo("curso")}{campo("disciplina")}{campo("orientador")}
            {id === "abnt" && campo("cidade")}{campo("ano")}
          </div>
        )}
        {capa && id === "abnt" && (
          <label className="campo estilo-campo">
            <span className="campo-rotulo">{t.campos.natureza}</span>
            <textarea className="entrada-texto sozinha multilinha" rows={2} value={d.natureza} onChange={(e) => setD((x) => ({ ...x, natureza: e.target.value }))} placeholder={naturezaPadrao(d)} />
          </label>
        )}
        <div className="formatar-opcoes">
          <Segmentado rotulo={t.letra} valor={fonte} aoMudar={setFonte} opcoes={[{ valor: "serifa", nome: "Times New Roman", fonte: '"Times New Roman", Tinos, serif' }, { valor: "semSerifa", nome: "Arial", fonte: "Arial, Arimo, sans-serif" }]} />
          <Interruptor rotulo={t.comSumario} ligado={sumario} aoMudar={setSumario} />
        </div>
        {velhas.length > 0 && !feito && (
          <div className="formatar-aviso" role="status"><p>{t.regrasMudaram(regras.nome)}</p><Mudancas lista={velhas} /><p>{t.regrasMudaramComo}</p></div>
        )}
        <div className="janela-acoes inicio">
          <Button className="botao principal" onPress={formatar}>{feito ? t.denovo : t.formatar(regras.nome)}</Button>
          {!feito && <span className="campo-ajuda">{t.nadaSome}</span>}
        </div>
        </>}
        {avisos && (
          <section className="formatar-falta">
            <h3>{avisos.length ? t.falta : t.nadaFalta}</h3>
            {avisos.length > 0 && <ul className="formatar-lista">{avisos.map((a, i) => <li key={i}>{t.aviso(a)}</li>)}</ul>}
          </section>
        )}
        <details className="referencia-colar">
          <summary>{t.regras(regras.nome, regras.versao)}</summary>
          <dl className="formatar-regras">{regrasEmFrases(regras).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className="campo-ajuda">{t.manual}</p>
          {busca.fase === "nova" ? (
            <div className="formatar-aviso" role="status">
              <p>{t.achouNova(busca.pacote.versao)}</p>
              <Mudancas lista={(["abnt", "apa"] as const).flatMap((n) => oQueMudou(normas.normas[n], busca.pacote.normas[n]).map((m) => ({ ...m, nome: `${busca.pacote.normas[n].nome}: ${m.nome}` })))} />
              <div className="janela-acoes inicio">
                <Button className="botao principal" onPress={() => { void guardarNormas(busca.pacote).then(() => setBusca({ fase: "em-dia" })); }}>{t.usarNovas}</Button>
                <Button className="botao" onPress={() => setBusca({ fase: "nada" })}>{t.agoraNao}</Button>
              </div>
            </div>
          ) : (
            <p className="formatar-busca">
              <Button className="botao" isDisabled={busca.fase === "procurando"} onPress={() => void procurar()}>{busca.fase === "procurando" ? t.procurando : t.procurar}</Button>
              <span role="status">{busca.fase === "em-dia" ? t.emDia : busca.fase === "erro" ? t.erroBusca : ""}</span>
            </p>
          )}
        </details>
      </div>
    </Janela>
  );
}
