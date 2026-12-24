// "Salvar ou enviar" (documento e caderno): os formatos, o preparo do arquivo e a entrega
// pelo jeito do aparelho (Compartilhar no iPad, "Salvar como" no computador).
import { useState } from "react";
import { Button } from "react-aria-components";
import { conectar, contaConectada, conectoresDisponiveis, ESCOPO_TAREFAS, temEscopo, type ContaConectada } from "../conectores/google";
import { salvarNoDrive } from "../conectores/drive";
import { JanelaClassroom } from "../conectores/JanelaClassroom";
import { api } from "../api";
import { ExternalLink } from "../icones";
import { useRecado } from "../app/Recado";
import { Janela } from "../componentes/Janela";
import { textos } from "../textos/pt-BR";
import { compartilhar, entregarArquivo, PrecisaDeToque } from "./entregar";

const t = textos.caderno.enviar;

export interface ArquivoPronto {
  nome: string;
  tipo: string;
  dados: Blob | Uint8Array;
  filtro: { nome: string; extensao: string };
  /** Recado a mais (ex.: fonte que entrou por uma parecida). */
  aviso?: string;
}

export function useEnviar({ opcoes, aoEscolher, google }: {
  opcoes: { id: string; nome: string }[];
  aoEscolher: (id: string) => Promise<ArquivoPronto | null>;
  /** Opções da conta Google: qual formato vai para o Drive e o Classroom (PDF) e qual vira Google Docs (Word). */
  google?: { pdf: string; word?: string };
}) {
  const recado = useRecado();
  const [ocupado, setOcupado] = useState(false);
  const [pronto, setPronto] = useState<File | null>(null);
  const [noDrive, setNoDrive] = useState<{ nome: string; link: string; docs: boolean } | null>(null);
  /** O que a pessoa escolheu e a conta que já tem (o Classroom pede uma permissão a mais). */
  const [semConta, setSemConta] = useState<{ qual: string; conta: ContaConectada | null } | null>(null);
  const [classroom, setClassroom] = useState(false);
  const tg = textos.conectores.enviar;
  /** Drive, Docs e Classroom: sem conta ligada, oferece ligar ali mesmo. */
  const noGoogle = async (qual: string) => {
    if (!google) return;
    const conta = await contaConectada().catch(() => null);
    if (!conta || (qual === "g:classroom" && !temEscopo(conta, ESCOPO_TAREFAS))) { setSemConta({ qual, conta }); return; }
    if (qual === "g:classroom") { setClassroom(true); return; }
    setOcupado(true);
    recado(tg.salvando);
    try {
      const docs = qual === "g:docs";
      const a = await aoEscolher(docs && google.word ? google.word : google.pdf);
      if (!a) return;
      const r = await salvarNoDrive(a.nome, a.tipo, a.dados, { comoDocs: docs });
      setNoDrive({ nome: r.nome, link: r.link, docs });
    } catch (e) {
      recado(t.erro(e instanceof Error ? e.message : String(e)));
    } finally {
      setOcupado(false);
    }
  };
  const escolher = async (id: string) => {
    if (id.startsWith("g:")) { await noGoogle(id); return; }
    if (ocupado) return;
    setOcupado(true);
    recado(t.preparando);
    try {
      const a = await aoEscolher(id);
      if (!a) return;
      const e = await entregarArquivo(a.nome, a.tipo, a.dados, a.filtro);
      if (e.como === "salvo" && e.onde) recado(t.salvo(e.onde));
      else if (e.como === "baixado") recado(t.baixado(a.nome));
      else if (e.como === "compartilhado") recado(t.compartilhado);
      if (a.aviso && e.como !== "cancelado") setTimeout(() => recado(a.aviso!), 2500);
    } catch (e) {
      if (e instanceof PrecisaDeToque) setPronto(e.arquivo);
      else recado(t.erro(e instanceof Error ? e.message : String(e)));
    } finally {
      setOcupado(false);
    }
  };
  /** O que dá para fazer, na ordem de mostrar. O grupo "google" só aparece onde a conta pode ser ligada. */
  const itens: { id: string; nome: string; google?: boolean }[] = [
    ...opcoes,
    ...(google && conectoresDisponiveis()
      ? [{ id: "g:drive", nome: tg.drive, google: true }, ...(google.word ? [{ id: "g:docs", nome: tg.docs, google: true }] : []), { id: "g:classroom", nome: tg.classroom, google: true }]
      : []),
  ];
  const paraClassroom = semConta?.qual === "g:classroom";
  const janelas = (
    <>
      <Janela titulo={tg.salvoTitulo} aberta={!!noDrive} aoFechar={() => setNoDrive(null)} pequena>
        <p>{noDrive ? tg.salvoTexto(noDrive.nome) : ""}</p>
        <div className="janela-acoes">
          <Button className="botao" onPress={() => setNoDrive(null)}>{textos.comum.fechar}</Button>
          <Button className="botao principal com-icone" autoFocus onPress={() => { const d = noDrive; setNoDrive(null); if (d) void api.abrirEndereco(d.link).catch(() => undefined); }}>
            <ExternalLink aria-hidden="true" size="1em" /> {noDrive?.docs ? tg.abrirDocs : tg.abrirDrive}
          </Button>
        </div>
      </Janela>
      <Janela titulo={paraClassroom ? tg.semClassroomTitulo : tg.semContaTitulo} aberta={!!semConta} aoFechar={() => setSemConta(null)} pequena>
        <p>{paraClassroom ? tg.semClassroomTexto : tg.semContaTexto}</p>
        <div className="janela-acoes">
          <Button className="botao" onPress={() => setSemConta(null)}>{textos.comum.cancelar}</Button>
          <Button className="botao principal" autoFocus onPress={() => {
            const s = semConta;
            setSemConta(null);
            if (!s) return;
            // Sem await antes: no iPad, a janela do Google só abre se nascer do toque.
            conectar(s.qual === "g:classroom" ? "classroom" : "drive", s.conta).then((c) => {
              if (s.qual === "g:classroom" && !temEscopo(c, ESCOPO_TAREFAS)) recado(textos.conectores.google.faltaClassroom);
              else void noGoogle(s.qual);
            }, (e) => recado(t.erro(e instanceof Error ? e.message : String(e))));
          }}>{paraClassroom ? textos.conectores.google.ligarClassroom : textos.conectores.google.ligar}</Button>
        </div>
      </Janela>
      {google && <JanelaClassroom aberta={classroom} aoFechar={() => setClassroom(false)} fazerArquivo={async () => { const a = await aoEscolher(google.pdf); return a ? { nome: a.nome, tipo: a.tipo, dados: a.dados } : null; }} />}
      <Janela titulo={t.prontoTitulo} aberta={!!pronto} aoFechar={() => setPronto(null)} pequena>
        <p>{pronto ? t.prontoTexto(pronto.name) : ""}</p>
        <div className="janela-acoes">
          <Button className="botao" onPress={() => setPronto(null)}>{textos.comum.fechar}</Button>
          <Button className="botao principal" autoFocus onPress={() => {
            const f = pronto;
            setPronto(null);
            if (f) void compartilhar(f).then((e) => { if (e.como === "compartilhado") recado(t.compartilhado); }, (er) => recado(t.erro(er instanceof Error ? er.message : String(er))));
          }}>{t.compartilhar}</Button>
        </div>
      </Janela>
    </>
  );
  return { itens, escolher: (id: string) => void escolher(id), ocupado, janelas };
}
