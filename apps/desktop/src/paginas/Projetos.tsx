import { Cabeca } from "../app/Cabeca";
import { CheckCircle2, Eye, FolderKanban, Pause, Plus, RefreshCw } from "../icones";
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useEffect, useRef, useState } from "react";
import { useRecado } from "../app/Recado";
import { Astro } from "../app/secoes";
import { AnelProgresso } from "../projetos/Anel";
import { Button, Form, ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { LinhaDoTempo } from "../projetos/LinhaDoTempo";
import { api, type EstadoProjeto, type PastaProjeto, type Projeto } from "../api";
import { Aviso, Campo } from "../componentes/Campo";
import { Confirmar, Janela } from "../componentes/Janela";
import { avisarMudanca, useMudancas } from "../dados";
import { useComLimite } from "../projetos/Limite";
import { SeletorLimite } from "../projetos/SeletorLimite";
import {
  CabecalhoPasta, corSugerida, FileiraPastas, FormPastaProjeto, idArrastePasta, idArrasteProjeto, lembrarPasta, MenuPorEmPasta, ouvintesNaCaptura, pastaLembrada,
} from "../projetos/Pastas";
import { contarNoLimite, haQuanto, horaDeOlhar, linhaPausa } from "../projetos/tempo";
import { textos } from "../textos/pt-BR";

const t = textos.projetos;
const tp = textos.pastasProjeto;
const pastaVazia = (pastas: PastaProjeto[]): PastaProjeto => ({ id: "", nome: "", cor: corSugerida(pastas), ordem: 0, criadoEm: 0 });

const GRUPOS: EstadoProjeto[] = ["ativo", "em_uso", "pausado", "concluido"];

/**
 * Mouse e caneta pegam depois de mexer 6 px; o dedo espera 200 ms parado
 * (deslizar rápido continua rolando a página, como nos quadros).
 */
function useSensoresPastas() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );
}

/** Cartão de projeto que pode ser arrastado até uma pasta. */
function LinhaProjetoArrastavel({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: idArrasteProjeto(id) });
  return (
    <li ref={setNodeRef} {...ouvintesNaCaptura(listeners)} className="linha dupla pj-linha" data-arrastando={isDragging || undefined}>
      {children}
    </li>
  );
}

export function Projetos({ aoAbrir: abrirProjeto }: { aoAbrir: (id: string) => void; aoMudarLimite?: () => void }) {
  // Logo depois de arrastar, o toque que solta não abre nada.
  const arrastouEm = useRef(0);
  const acabouDeArrastar = () => Date.now() - arrastouEm.current < 400;
  const aoAbrir = (id: string) => {
    if (!acabouDeArrastar()) abrirProjeto(id);
  };
  const [arrastando, setArrastando] = useState<string | null>(null);
  const sensores = useSensoresPastas();
  const recado = useRecado();
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [limite, setLimite] = useState(3);
  const [criando, setCriando] = useState(false);
  const [visao, setVisao] = useState<"lista" | "linha">(() => {
    try {
      return localStorage.getItem("orbita.visao-projetos") === "linha" ? "linha" : "lista";
    } catch {
      return "lista";
    }
  });
  const [erro, setErro] = useState<string | null>(null);
  // Pastas: null enquanto carrega (para não esquecer a pasta lembrada antes da hora).
  const [pastas, setPastas] = useState<PastaProjeto[] | null>(null);
  const [pastaId, setPastaId] = useState<string | null>(pastaLembrada);
  const [editandoPasta, setEditandoPasta] = useState<PastaProjeto | null>(null);
  const [apagandoPasta, setApagandoPasta] = useState<PastaProjeto | null>(null);
  // Projeto que entra na pasta criada pelo menu "Pôr em pasta" do cartão.
  const [porNaNova, setPorNaNova] = useState<string | null>(null);
  const mudancas = useMudancas();

  useEffect(() => {
    Promise.all([api.listarProjetos(), api.limiteProjetos(), api.listarPastasProjeto()]).then(
      ([p, l, ps]) => (setProjetos(p), setLimite(l), setPastas(ps)),
      (e) => setErro(String(e?.message ?? e)),
    );
  }, [mudancas]);

  const escolherPasta = (id: string | null) => {
    if (acabouDeArrastar()) return;
    setPastaId(id);
    lembrarPasta(id);
  };
  // Pasta apagada (aqui ou em outro aparelho): volta para Todos.
  const pasta = pastaId && pastas ? pastas.find((p) => p.id === pastaId) ?? null : null;
  useEffect(() => {
    if (pastas && pastaId && !pastas.some((p) => p.id === pastaId)) escolherPasta(null);
  }, [pastas, pastaId]);

  const executar = async (acao: () => Promise<unknown>) => {
    setErro(null);
    try {
      await acao();
      avisarMudanca();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  };
  const moverPasta = (passo: -1 | 1) => {
    if (!pastas || !pasta) return;
    const ids = pastas.map((p) => p.id);
    const i = ids.indexOf(pasta.id);
    const j = i + passo;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setPastas(ids.map((id) => pastas.find((p) => p.id === id)!));
    void executar(() => api.reordenarPastasProjeto(ids));
  };

  const arrastandoRef = useRef("");
  const aoComecarArrastar = (e: DragStartEvent) => {
    arrastandoRef.current = String(e.active.id);
    setArrastando(String(e.active.id));
  };
  /** Nome de quem está sendo arrastado ou de onde está (para o leitor de tela). */
  const nomeDoArraste = (id: string) =>
    id.startsWith("projeto:")
      ? projetos.find((p) => p.id === id.slice("projeto:".length))?.titulo ?? ""
      : pastas?.find((p) => p.id === id.slice("pasta:".length))?.nome ?? "";
  const aoSoltar = (e: DragEndEvent) => {
    setArrastando(null);
    arrastouEm.current = Date.now();
    const de = String(e.active.id);
    const para = e.over ? String(e.over.id) : null;
    if (!para || !pastas || !para.startsWith("pasta:")) return;
    const destino = para.slice("pasta:".length);
    if (de.startsWith("pasta:")) {
      const ids = pastas.map((p) => p.id);
      const i = ids.indexOf(de.slice("pasta:".length));
      const j = ids.indexOf(destino);
      if (i < 0 || j < 0 || i === j) return;
      const nova = arrayMove(ids, i, j);
      setPastas(nova.map((id) => pastas.find((p) => p.id === id)!));
      void executar(() => api.reordenarPastasProjeto(nova));
    } else if (de.startsWith("projeto:")) {
      const projeto = projetos.find((p) => p.id === de.slice("projeto:".length));
      const alvo = pastas.find((p) => p.id === destino);
      if (!projeto || !alvo) return;
      if (projeto.pastas.includes(alvo.id)) {
        recado(tp.jaEstaNaPasta(projeto.titulo, alvo.nome));
        return;
      }
      void executar(async () => {
        await api.definirPastaDoProjeto(projeto.id, alvo.id, true);
        recado(tp.postoNaPasta(projeto.titulo, alvo.nome));
      });
    }
  };
  const tituloArrastando = arrastando?.startsWith("projeto:")
    ? projetos.find((p) => p.id === arrastando.slice("projeto:".length))?.titulo
    : arrastando?.startsWith("pasta:")
      ? pastas?.find((p) => p.id === arrastando.slice("pasta:".length))?.nome
      : undefined;

  // O resumo é sempre de todos os projetos; a pasta só filtra a lista.
  const ativos = contarNoLimite(projetos);
  const emUso = projetos.filter((p) => p.estado === "em_uso").length;
  // Ninguém precisa de limite, pasta e linha do tempo antes de ter o primeiro projeto.
  const semNada = pastas !== null && projetos.length === 0 && pastas.length === 0;
  const visiveis = pasta ? projetos.filter((p) => p.pastas.includes(pasta.id)) : projetos;

  return (
    <DndContext
      sensors={sensores}
      onDragStart={aoComecarArrastar}
      onDragEnd={aoSoltar}
      onDragCancel={() => setArrastando(null)}
      accessibility={{
        screenReaderInstructions: { draggable: tp.arrastarInstrucoes },
        announcements: {
          onDragStart: () => `${tp.arrastandoAnuncio(nomeDoArraste(arrastandoRef.current))}`,
          onDragOver: ({ over }) => (over ? tp.sobreAnuncio(nomeDoArraste(String(over.id))) : tp.foraAnuncio),
          onDragEnd: ({ over }) => (over ? tp.soltouAnuncio(nomeDoArraste(String(over.id))) : tp.canceladoAnuncio),
          onDragCancel: () => tp.canceladoAnuncio,
        },
      }}
    >
    <div className="pagina">
      <Cabeca titulo={t.titulo} intro={semNada ? undefined : `${t.intro} ${t.dicaVisoes}`}>
        <Button className="botao principal" onPress={() => setCriando(true)}>
          <Plus aria-hidden="true" size="1.1em" /> {t.novo}
        </Button>
      </Cabeca>
      <Aviso>{erro}</Aviso>
      {semNada && (
        <div className="rotina-vazio largura-leitura">
          <p className="rotina-vazio-titulo">{t.primeiroTitulo}</p>
          <p className="texto-suave">{t.primeiroTexto}</p>
          <ol className="rotina-vazio-passos">{t.primeiroPassos.map((x) => <li key={x}>{x}</li>)}</ol>
        </div>
      )}
      {pastas !== null && !semNada && (<>
      {/* Quantos projetos estão tocando, num anel; a mesma linha abre "Mudar o limite". */}
      <details className="limite-inline pj-limite">
        <summary>
          <AnelProgresso feito={ativos} total={limite} numero={ativos} grande />
          <span className="pj-limite-txt">{t.resumo(ativos, limite, emUso)}</span>
          <span className="pj-limite-mudar">{t.mudarLimite}</span>
        </summary>
        <SeletorLimite
          valor={limite}
          aoMudar={async (n) => {
            setErro(null);
            try {
              await api.definirLimiteProjetos(n);
              setLimite(n);
            } catch (e) {
              setErro(e instanceof Error ? e.message : String(e));
            }
          }}
        />
        <p className="campo-ajuda">{textos.limite.explicacao}</p>
      </details>

      {pastas && (
        <SortableContext items={pastas.map((p) => idArrastePasta(p.id))} strategy={rectSortingStrategy}>
        <FileiraPastas
          pastas={pastas}
          projetos={projetos}
          selecionada={pasta?.id ?? null}
          aoSelecionar={escolherPasta}
          aoNova={() => (setPorNaNova(null), setEditandoPasta(pastaVazia(pastas ?? [])))}
        />
        </SortableContext>
      )}
      {pastas && pastas.length > 0 && !pasta && <p className="campo-ajuda">{tp.ajudaAtalho}</p>}
      {pasta && pastas && (
        <CabecalhoPasta
          pasta={pasta}
          posicao={pastas.indexOf(pasta)}
          total={pastas.length}
          aoVoltar={() => escolherPasta(null)}
          aoEditar={() => setEditandoPasta(pasta)}
          aoMover={moverPasta}
          aoApagar={() => setApagandoPasta(pasta)}
        />
      )}
      {pasta && visiveis.length === 0 && <p className="texto-suave largura-leitura">{tp.vazia}</p>}

      <ToggleButtonGroup
        aria-label={t.visualizacao}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[visao]}
        onSelectionChange={(k) => {
          const v = [...k][0] as "lista" | "linha";
          setVisao(v);
          try {
            localStorage.setItem("orbita.visao-projetos", v);
          } catch {
            // Só não lembra da escolha.
          }
        }}
        className="segmentado"
      >
        <ToggleButton id="lista" className="segmentado-opcao">{t.lista}</ToggleButton>
        <ToggleButton id="linha" className="segmentado-opcao">{t.linhaDoTempo}</ToggleButton>
      </ToggleButtonGroup>

      {visao === "linha" && (!pasta || visiveis.length > 0) && <LinhaDoTempo projetos={visiveis} aoAbrir={aoAbrir} />}

      {visao === "lista" && (!pasta || visiveis.length > 0) && GRUPOS.map((g) => {
        const lista = visiveis.filter((p) => p.estado === g);
        if ((g === "concluido" || g === "em_uso") && lista.length === 0) return null;
        return (
          <section key={g} className="bloco pj-grupo" aria-labelledby={`grupo-${g}`}>
            <h2 id={`grupo-${g}`}>{t.grupos[g]}</h2>
            {g === "em_uso" && <p className="texto-suave grupo-ajuda">{t.ajudaEmUso}</p>}
            {lista.length === 0 ? (
              <p className="linha vazia">{t.vazioGrupo[g]}</p>
            ) : (
              <ul className="pj-lista">
                {lista.map((p) => (
                  <LinhaProjetoArrastavel key={p.id} id={p.id}>
                    <CartaoProjeto projeto={p} aoAbrir={() => aoAbrir(p.id)} />
                    <MenuPorEmPasta projeto={p} pastas={pastas ?? []} aoNova={() => (setPorNaNova(p.id), setEditandoPasta(pastaVazia(pastas ?? [])))} />
                  </LinhaProjetoArrastavel>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      </>)}

      <Janela titulo={editandoPasta?.id ? tp.editarTitulo : tp.novaTitulo} aberta={editandoPasta !== null} aoFechar={() => setEditandoPasta(null)}>
        {editandoPasta && (
          <FormPastaProjeto
            key={editandoPasta.id || "nova"}
            inicial={editandoPasta}
            aoFechar={() => setEditandoPasta(null)}
            aoSalva={async (p) => {
              if (porNaNova) await api.definirPastaDoProjeto(porNaNova, p.id, true);
              setPorNaNova(null);
            }}
          />
        )}
      </Janela>
      <Confirmar
        titulo={tp.apagarTitulo}
        texto={apagandoPasta ? tp.apagarTexto(apagandoPasta.nome) : ""}
        confirmar={tp.apagar}
        aberta={apagandoPasta !== null}
        aoCancelar={() => setApagandoPasta(null)}
        aoConfirmar={() => {
          const id = apagandoPasta?.id;
          setApagandoPasta(null);
          if (id) void executar(async () => (await api.excluirPastaProjeto(id), escolherPasta(null)));
        }}
      />
      <NovoProjeto aberta={criando} aoFechar={() => setCriando(false)} aoCriado={(id) => (setCriando(false), aoAbrir(id))} />
    </div>
    <DragOverlay dropAnimation={null}>
      {tituloArrastando ? <div className="arraste-etiqueta" aria-hidden="true">{tituloArrastando}</div> : null}
    </DragOverlay>
    </DndContext>
  );
}

/**
 * Resumo de um projeto: título, onde parou e progresso discreto. O cartão inteiro abre o projeto.
 * Pausado: "Pausado há 3 dias. Última coisa: …", para lembrar o contexto sem precisar abrir.
 */
export function CartaoProjeto({ projeto: p, aoAbrir }: { projeto: Projeto; aoAbrir: () => void }) {
  const proximo = p.ondeParei?.proximoPasso;
  const pausa = linhaPausa(p);
  const olhar = horaDeOlhar(p);
  const emUso = p.estado === "em_uso" ? t.emUsoDesde(haQuanto(p.revisadoEm ?? p.alteradoEm)) : null;
  const contexto = pausa ?? emUso ?? (proximo ? t.proximo(proximo) : t.semProximo);
  // O estado aparece no ícone (não só na cor): pausa, em uso, concluído.
  const icone = p.estado === "pausado" ? Pause : p.estado === "em_uso" ? RefreshCw : p.estado === "concluido" ? CheckCircle2 : FolderKanban;
  return (
    <Button
      className={`abre pj-projeto projeto-${p.estado}`}
      onPress={aoAbrir}
    >
      <Astro secao="projetos" icone={icone} cor={p.estado === "pausado" || p.estado === "concluido" ? "var(--cor-texto-suave)" : undefined} />
      <span className="linha-txt">
        <span className="pj-titulo quebra">{p.titulo}</span>
        {olhar && (
          <span className="aviso-olhar">
            <Eye aria-hidden="true" size="1em" /> {t.horaDeOlhar}
          </span>
        )}
        <small className="quebra">{contexto}</small>
        <small>{t.progresso(p.tarefasFeitas, p.tarefasTotal)}</small>
      </span>
      {p.tarefasTotal > 0 && <AnelProgresso feito={p.tarefasFeitas} total={p.tarefasTotal} />}
    </Button>
  );
}

function NovoProjeto({ aberta, aoFechar, aoCriado }: { aberta: boolean; aoFechar: () => void; aoCriado: (id: string) => void }) {
  const [titulo, setTitulo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const comLimite = useComLimite();

  const criar = async () => {
    setErro(null);
    try {
      await comLimite(
        async () => {
          const p = await api.criarProjeto(titulo, true);
          setTitulo("");
          avisarMudanca();
          aoCriado(p.id);
        },
        async () => {
          const p = await api.criarProjeto(titulo, false);
          setTitulo("");
          aoCriado(p.id);
        },
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Janela titulo={t.novoTitulo} aberta={aberta} aoFechar={aoFechar}>
      <Form className="formulario" onSubmit={(e) => (e.preventDefault(), titulo.trim() && criar())}>
        <Campo rotulo={t.nomeDoProjeto} valor={titulo} aoMudar={setTitulo} autoFocus />
        <Aviso>{erro}</Aviso>
        <div className="janela-acoes">
          <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
          <Button className="botao principal" type="submit" isDisabled={!titulo.trim()}>{t.criar}</Button>
        </div>
      </Form>
    </Janela>
  );
}
