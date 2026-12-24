import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button, Form, Label, Menu, MenuItem, MenuTrigger, Popover, Radio, RadioGroup } from "react-aria-components";
import { EditorContent, useEditor } from "@tiptap/react";
import { apagarComRabisco, ehRabisco, caminhoDeForma, reconhecerForma, cenaVazia, desenhoDeTraco, MODELOS_PINCEL, novaSemente, elementoDentro, escalar, FERRAMENTAS, formaAtingida, fragmentosAoApagar, lerCena, limitesDe, MODELOS_PAPEL, papelDataUri, azulejoPapel, papelPadrao, rotacionar, serializarCena, TAMANHOS, TIPOS_FORMA, transladar, type AlinharTexto, type Cena, type CoresPapel, type Elemento, type Ferramenta, type Forma, type Imagem, type Ligacao, type ModeloPapel, type ModeloPincel, type Papel, type Ponto, type Ponto2, type Texto, type TipoForma, type Traco } from "@orbita/caderno";
import { agrupar, ajustarConectores, desagrupar, elementoNoPonto, expandirGrupos, FECHADAS, idsNoRetangulo, imagemAtingida, juntarCenas, limitesDoElemento, moverUmNivel, objetoNoPonto, objetoParaPegar, ordenarTudo, soltarSetasMovidas, temGrupo, type MedidaTexto } from "./edicao";
import { areaParaExportar, crescerAte, deslocamentoPara, ehInfinito, escalaDaImagem, medidaInfinito, tamanhoInfinito } from "./infinito";
import { ensinarPalavra, lerMinhaLetra } from "./minhaLetra";
import { comporSeparado, encaixar, lerAlfabeto, podeEscrever } from "./alfabeto";
import { lerAssuntos, ligarAssunto } from "../academico/assuntos";
import { EscolherMateria } from "../academico/EscolherMateria";
import { pegarPedido } from "../app/abrirDepois";
import { ICONES_FORMA, IconeAlca, IconeLaser, IconeSeta } from "./iconesCaderno";
import { api, CORES_ETIQUETA, type Caderno, type EstadoIa, type PaginaCaderno, type PastaCaderno } from "../api";
import { reduzirImagem } from "../fundo";
import { useReescrever } from "../ia/Reescrever";
import { useDitar } from "../ditado/Ditar";
import { CriarImagemIa } from "./CriarImagemIa";
import { Aviso, Campo } from "../componentes/Campo";
import { Interruptor } from "../componentes/Interruptor";
import { Confirmar, Janela } from "../componentes/Janela";
import { Segmentado } from "../componentes/Segmentado";
import { Bold, Bookmark, FileUp, GripVertical, MoreHorizontal, ChevronLeft, ChevronRight, ImagePlus, PenLine, Plus, Ruler, Sparkles } from "../icones";
import { urlAdesivo, urlCapaArte } from "./galeria";
import { RenderCapaCena } from "./CapaEditor";
import { CORES_LINHA, CORES_PAPEL, SeletorCor } from "./SeletorCor";
import { CamadaDocumento, DocumentoEstatico } from "./Documento";
import { coladoDoEvento, htmlDaCaixa, lerAreaDeTransferencia, textoParaHtml, type Colado } from "./colar";
import { EditarImagem, type ModoEdicao } from "./EditarImagem";
import { carregarImagem, transformar } from "./imagemEdicao";
import { DocumentoAberto } from "./DocumentoAberto";
import { AbasCadernos } from "./AbasCadernos";
import { achadoDe, mostrarAchado, pedirAchado, useAchado } from "./achar";
import { AdesivosPainel } from "./Adesivos";
import { JanelaApagados } from "./Apagados";
import { CamadaLigacoes, endereco, JanelaLigar } from "./Ligacoes";
import { ProcurarNosCadernos } from "./Procurar";
import { abasValidas, abrirAba, fecharAba } from "./abas";
import { useMeusEstilos } from "./editor/meusEstilos";
import { PainelLateral, type AbaPainel } from "./PainelLateral";
import { BarraSelecao, type AcoesArea, type AncoraSelecao } from "./BarraSelecao";
import { iaDoCaderno } from "./iaModelo";
import { htmlDaIa, PainelIa, type Alcance, type ContextoIa } from "./PainelIa";
import { elementosDoMapa, lerMapa } from "./mapaMental";
import { aplicarNasCenas, arranjoDasPaginas, descreverCaderno, lerMudancas, lerReversoes, marcaDaCena, trocarIdsDaReversao, type Mudanca, type PaginaParaIa, type ReversaoIa } from "./agenteIa";
import { PainelBiblioteca } from "./PainelBiblioteca";
import { PainelFontes } from "./PainelFontes";
import { amostrar, buscar, lerFontes, lerTrechos, montarTrechos } from "./fontes";
import { acaoDaTecla, canetaApagando, ehEspaco } from "./atalhosCaderno";
import { ehImagem, ehPdf, MAXIMO_PAGINAS, nomeSemExtensao, ordensEntre, tamanhoImportado } from "./importarPaginas";
import { CamadaCorrecao, type MarcaEscrita } from "./CorrecaoEscrita";
import { imagemComCaixas, palavrasDaPagina } from "./escrita";
import { cenaParaGuardar, copiarElementos, guardarNaBiblioteca, normalizarObjetos, type DadosBiblioteca, type ItemBiblioteca } from "./biblioteca";
import { useEnviar, type ArquivoPronto } from "../exportar/MenuEnviar";
import { nomeDeArquivo } from "../exportar/entregar";
import { medir, type PaginaMedida } from "../exportar/medir";
import { useCorDoPapel, useTemaCaderno } from "./temaCaderno";
import { andarNoTexto, useTextoAtivo } from "./editor/ativo";
import { TiraTexto } from "./editor/MargemTexto";
import { extensoesBase } from "./editor/extensoes";
import { acaoDoGesto, criarDetectorDeToques, type AcaoGesto } from "./gestos";
import { comPasso, comTextoPronto, paginaDoPasso, type Historia } from "./historia";
import { lerOnde, useGuardarOnde, type OndeParou } from "./onde";
import { useJaEstevePerto, usePerto } from "./perto";
import { ENCAIXE_PADRAO, larguraDaPagina, paginaAoSoltar, paginaNaPosicao, type Encaixe } from "./visor";
import { assentarTexto, caixaDe, centrarNaForma, escreverNaForma, ligarCaixas, LADOS_CAIXA, novaCaixa, type Cantos, type LadoCaixa } from "./caixas";
import { Estante } from "./Estante";
import { ConferirFoto, useFoto } from "./FotoLida";
import { caixasDaFoto, criarDaFoto, ehRecente, fotosDe, guardarFotos, marcarLida } from "./criarDaFoto";
import { resolverDuvida, textoDaFoto } from "./foto";
import { Lugares } from "./BalaoLugares";
import { enquadrar, lugarAtual, lugaresDe, nomeDoLugar, type Area, type Lugar } from "./lugares";
import { CAPAS_ARTE, CAPAS_GALERIA, estiloCapa, letraDaEtiqueta, motivoDe, PanoCapa, type CapaPintada } from "./capasProntas";
import { NOMES_DESENHO_CAPA } from "./desenhosCapa";
import { CAPA_NA_PAGINA, capaIntocada, capaJaDecidida, capaNaPagina, SEM_CAPA, cenaDaCapaAntiga, lerCenaCapa, temCapaCena, tituloDaCapa } from "./capa";
import { FONTES } from "../preferencias";
import { avisarMudanca, useMudancas } from "../dados";
import { corContraste, CORES_PASTA, NOMES_COR_PASTA } from "../componentes/coresPasta";
import { ABRIR_MENU, useEntrarImersivo } from "../app/Imersivo";
import { useRecado } from "../app/Recado";
import { useAula } from "./aula/Aula";
import { carimbar } from "./aula/aulas";
import { CamadaFitas } from "./CamadaFitas";
import { COR_FITA, ehFita, fitaDoArrasto, fitaLevantada, mostrarTodas, tocarFitaDoTexto } from "./fita";
import { gravadorAgora, horaDaAula, pararAula } from "./aula/gravador";
import { corteAgora, depoisDoCorte, ligarToque, ouvirEscrita, useDoTocador } from "./aula/tocador";
import { Nanquim } from "../app/secoes";
import { Balao, BotaoCad, EscolhasBalao, Gota, Grossuras, LADOS_MARGEM, LinhaBalao, nomeDaCor, Tintas, useBalao, useLadoMargem, type LadoMargem } from "./Margem";
import { DESENHO_ESCRITA, MargemCaderno, type QualBalao } from "./MargemCaderno";
import { comCor, ehEscrita, ESCRITAS, FORMAS, gravarPref, gravarTintas, grupoDe, lerPref, lerTintas, type Escrita, type FerramentaUI, type ModoBorracha } from "./ferramentas";
import { textos } from "../textos/pt-BR";
import { useGuardarAoSair } from "../pendencias";

const t = textos.caderno;
const tm = t.margem;
const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Cada caderno novo já vem com uma cor diferente do anterior, para se achar pela cor. */
const CORES_DA_VEZ = ["ceu", "terra", "musgo", "mar", "areia", "rosa", "cinza", "lavanda"] as const;

export function PaginaCaderno() {
  // Os estilos da pessoa (o CSS deles) valem na estante, nas miniaturas e nas páginas.
  useMeusEstilos();
  const [cadernos, setCadernos] = useState<Caderno[]>([]);
  const [pastas, setPastas] = useState<PastaCaderno[]>([]);
  const [editando, setEditando] = useState<Caderno | null>(null);
  const [excluindo, setExcluindo] = useState<Caderno | null>(null);
  const [editandoPasta, setEditandoPasta] = useState<PastaCaderno | null>(null);
  const [excluindoPasta, setExcluindoPasta] = useState<PastaCaderno | null>(null);
  const [aberto, setAberto] = useState<Caderno | null>(null);
  // Abas dos cadernos abertos: ficam na ordem em que foram abertas e só saem quando a pessoa fecha.
  const [abertas, setAbertas] = useState<string[]>(() => {
    try { const s = localStorage.getItem("caderno-abas"); if (s) { const v = JSON.parse(s); if (Array.isArray(v)) return v.filter((x) => typeof x === "string"); } } catch { /* ignora */ }
    return [];
  });
  const guardarAbas = (novo: string[]) => { try { localStorage.setItem("caderno-abas", JSON.stringify(novo)); } catch { /* ignora */ } };
  const [erro, setErro] = useState<string | null>(null);
  const recado = useRecado();
  const [apagados, setApagados] = useState(false);
  const [ia, setIa] = useState<EstadoIa | null>(null);
  useEffect(() => { api.estadoIa().then(setIa, () => {}); }, []);
  const mudancas = useMudancas();

  useEffect(() => {
    api.listarCadernos().then((cs) => {
      setCadernos(cs);
      // Pedido de outra tela (a matéria nos Estudos): abre o caderno direto.
      const pedido = pegarPedido("caderno");
      const c = pedido ? cs.find((x) => x.id === pedido) : undefined;
      if (c) abrir(c);
    }, (e) => setErro(mensagem(e)));
    api.listarPastasCaderno().then(setPastas, () => {});
  }, [mudancas]);

  const excluir = async () => {
    if (!excluindo) return;
    // Gravando nele: guarda a gravação antes (ela volta junto, se a pessoa recuperar o caderno).
    if (gravadorAgora()?.cadernoId === excluindo.id) await pararAula().catch(() => null);
    await api.excluirCaderno(excluindo.id);
    setExcluindo(null);
    avisarMudanca();
    recado(t.apagados.foiPara);
  };
  const excluirPasta = async () => {
    if (!excluindoPasta) return;
    await api.excluirPastaCaderno(excluindoPasta.id);
    setExcluindoPasta(null);
    avisarMudanca();
  };

  const abrir = (c: Caderno) => {
    setAbertas((r) => { const novo = abrirAba(r, c.id); guardarAbas(novo); return novo; });
    setAberto(c);
  };
  // De uma foto: a IA lê e já nasce o documento ou o quadro.
  const pastaDaFoto = useRef("");
  const foto = useFoto({
    onde: "estante",
    aoUsar: async (destino, leitura, fotos) => {
      const c = await criarDaFoto(destino === "aqui" ? "documento" : destino, leitura, fotos, { cor: CORES_DA_VEZ[cadernos.length % CORES_DA_VEZ.length], pastaId: pastaDaFoto.current });
      avisarMudanca();
      abrir(c);
    },
  });
  const fecharAbaDe = (id: string) => {
    const r = fecharAba(abertas, id, aberto?.id ?? "");
    setAbertas(r.abas); guardarAbas(r.abas);
    if (r.ir === null) setAberto(null);
    else if (r.ir) { const c = cadernos.find((x) => x.id === r.ir); setAberto(c ?? null); }
  };

  const atual = aberto ? cadernos.find((c) => c.id === aberto.id) ?? aberto : null;
  if (atual) {
    const abas = abasValidas(abertas, cadernos.map((c) => c.id)).map((id) => cadernos.find((c) => c.id === id)).filter((c): c is Caderno => !!c);
    if (atual.modo === "documento") return <DocumentoAberto key={atual.id} caderno={atual} abas={abas} aoTrocar={abrir} aoFecharAba={fecharAbaDe} aoFechar={() => setAberto(null)} />;
    return <CadernoAberto key={atual.id} caderno={atual} abas={abas} aoTrocar={abrir} aoFecharAba={fecharAbaDe} aoFechar={() => setAberto(null)} />;
  }

  const novo = (modo: Caderno["modo"], pastaId: string): Caderno => ({ id: "", nome: "", modo, capa: { tipo: "cor", valor: CORES_DA_VEZ[cadernos.length % CORES_DA_VEZ.length] }, pastaId, criadoEm: 0 });
  const moverParaPasta = async (c: Caderno, pastaId: string) => {
    try {
      await api.salvarCaderno({ ...c, pastaId });
      avisarMudanca();
    } catch (e) {
      setErro(mensagem(e));
    }
  };

  return (
    <>
      <Estante cadernos={cadernos} pastas={pastas} Miniatura={MiniaturaPagina} medidaDe={medidaDe} papelDe={papelDaPagina}
        aoAbrir={abrir} aoNovo={(modo, pastaId) => setEditando(novo(modo, pastaId))} aoFoto={(pastaId) => { pastaDaFoto.current = pastaId; foto.escolher(); }} aoNovaPasta={() => setEditandoPasta({ id: "", nome: "", criadoEm: 0 })}
        aoAchado={(a) => { const c = cadernos.find((x) => x.id === a.cadernoId); if (c) { pedirAchado(a); abrir(c); } }} aoApagados={() => setApagados(true)}
        aoEditar={setEditando} aoExcluir={setExcluindo} aoEditarPasta={setEditandoPasta} aoExcluirPasta={setExcluindoPasta} aoMover={(c, id) => void moverParaPasta(c, id)} />

      <Aviso>{erro}</Aviso>
      {foto.tela}
      <JanelaApagados aberta={apagados} Miniatura={MiniaturaPagina} aoFechar={() => setApagados(false)} />

      <Janela titulo={!editando ? "" : editando.id ? t.form.editarTitulos[editando.modo] : t.form.novoTitulos[editando.modo]} aberta={editando !== null} aoFechar={() => setEditando(null)}>
        {editando && <FormCaderno key={editando.id || "novo"} inicial={editando} pastas={pastas} ia={ia} aoMudarIa={setIa} aoFechar={() => setEditando(null)} aoCriar={abrir} />}
      </Janela>
      <Janela titulo={editandoPasta && editandoPasta.id ? t.pasta.editar : t.pasta.nova} aberta={editandoPasta !== null} aoFechar={() => setEditandoPasta(null)}>
        {editandoPasta && <FormPasta key={editandoPasta.id || "novo"} inicial={editandoPasta} aoFechar={() => setEditandoPasta(null)} />}
      </Janela>
      <Confirmar titulo={t.excluir} texto={excluindo ? t.confirmarExcluir(excluindo.nome) : ""} confirmar={t.excluir} aberta={excluindo !== null} aoCancelar={() => setExcluindo(null)} aoConfirmar={() => void excluir()} />
      <Confirmar titulo={t.pasta.excluir} texto={excluindoPasta ? t.pasta.confirmarExcluir(excluindoPasta.nome) : ""} confirmar={t.pasta.excluir} aberta={excluindoPasta !== null} aoCancelar={() => setExcluindoPasta(null)} aoConfirmar={() => void excluirPasta()} />
    </>
  );
}

function EscolherCapa({ capa, aoMudar, ia, aoMudarIa }: { capa: CapaPintada; aoMudar: (c: CapaPintada) => void; ia: EstadoIa | null; aoMudarIa: (e: EstadoIa) => void }) {
  const [modo, setModo] = useState<"cor" | "galeria" | "imagem">(capa.tipo === "arte" ? "galeria" : capa.tipo);
  const [iaAberta, setIaAberta] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState(false);

  const usarImagem = async (origem: string | File) => {
    setOcupado(true);
    const u = typeof origem === "string" ? origem : URL.createObjectURL(origem);
    try {
      const red = await reduzirImagem(u, 700);
      aoMudar({ tipo: "imagem", valor: red });
    } catch { /* ignora imagem inválida */ } finally {
      if (typeof origem !== "string") URL.revokeObjectURL(u);
      setOcupado(false);
    }
  };

  return (
    <div className="campo">
      <span className="campo-rotulo">{t.form.capa}</span>
      <Segmentado<"cor" | "galeria" | "imagem"> rotulo={t.capas.tipo} rotuloOculto valor={modo} aoMudar={setModo}
        opcoes={[{ valor: "cor", nome: t.capas.cores }, { valor: "galeria", nome: t.capas.galeria }, { valor: "imagem", nome: t.capas.imagem }]} />

      {modo === "cor" && <CoresCapa valor={capa.tipo === "cor" ? capa.valor : ""} aoMudar={(v) => aoMudar({ tipo: "cor", valor: v, ...(capa.desenho !== undefined ? { desenho: capa.desenho } : {}) })} />}
      {modo === "cor" && capa.tipo === "cor" && (
        <RadioGroup className="campo" value={capa.desenho ?? ""} onChange={(v) => aoMudar({ ...capa, desenho: v as CapaPintada["desenho"] })} orientation="horizontal" aria-label={t.capas.motivo}>
          <div className="capa-motivos">
            {(["", ...NOMES_DESENHO_CAPA] as const).map((d) => (
              <Radio key={d || "liso"} value={d} className="capa-motivo" aria-label={d ? t.capas.motivos[d] : t.capas.motivoSem}>
                <span style={estiloCapa(capa)}><PanoCapa desenho={d} /></span>
              </Radio>
            ))}
          </div>
        </RadioGroup>
      )}

      {modo === "galeria" && (
        <RadioGroup className="campo"
          value={capa.tipo === "arte" ? `a:${capa.valor}` : capa.tipo === "galeria" ? `g:${capa.valor}` : ""}
          onChange={(v) => { const i = v.indexOf(":"); const k = v.slice(0, i); const id = v.slice(i + 1); aoMudar(k === "a" ? { tipo: "arte", valor: id } : { tipo: "galeria", valor: id }); }}
          aria-label={t.capas.galeria}>
          <div className="caderno-galeria">
            {CAPAS_ARTE.map((g) => (
              <Radio key={g.id} value={`a:${g.id}`} className="caderno-galeria-opcao" aria-label={g.nome}>
                <span className="caderno-galeria-amostra" style={{ backgroundImage: `url("${urlCapaArte(g.id)}")`, backgroundSize: "cover", backgroundPosition: "center" }} aria-hidden="true" />
                <span className="pequeno">{g.nome}</span>
              </Radio>
            ))}
            {CAPAS_GALERIA.map((g) => (
              <Radio key={g.id} value={`g:${g.id}`} className="caderno-galeria-opcao" aria-label={g.nome}>
                <span className="caderno-galeria-amostra" style={{ background: g.css }} aria-hidden="true" />
                <span className="pequeno">{g.nome}</span>
              </Radio>
            ))}
          </div>
        </RadioGroup>
      )}

      {modo === "imagem" && (
        <div className="caderno-capa-imagem">
          {capa.tipo === "imagem" && capa.valor
            ? <div className="caderno-capa-previa" role="img" aria-label={t.capas.preview} style={estiloCapa(capa)} />
            : <p className="campo-ajuda">{t.capas.semImagem}</p>}
          <div className="botoes">
            <Button className="botao com-icone" isDisabled={ocupado} onPress={() => fileRef.current?.click()}><ImagePlus aria-hidden="true" size="1em" /> {capa.tipo === "imagem" && capa.valor ? t.capas.trocar : t.capas.enviar}</Button>
            <Button className="botao com-icone" isDisabled={ocupado} onPress={() => setIaAberta(true)}><Sparkles aria-hidden="true" size="1em" /> {t.capas.criarIa}</Button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void usarImagem(f); e.target.value = ""; }} />
          <Janela titulo={t.imagemIa.titulo} aberta={iaAberta} aoFechar={() => setIaAberta(false)}>
            {iaAberta && <CriarImagemIa ia={ia} aoMudarIa={aoMudarIa} aoInserir={async (dataUrl) => { await usarImagem(dataUrl); setIaAberta(false); }} />}
          </Janela>
        </div>
      )}
    </div>
  );
}

/** As cores de capa (a mesma cor vai na tira do nome, em quadros e documentos). */
function CoresCapa({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  return (
    <RadioGroup className="campo" value={valor} onChange={aoMudar} orientation="horizontal" aria-label={t.capas.cores}>
      <div className="cores-etiqueta">
        {CORES_ETIQUETA.map((c) => (
          <Radio key={c} value={c} className="cor-opcao" aria-label={textos.ideias.cores[c]}>
            <span className="etiqueta-cor grande" style={{ background: `var(--capa-${c})` }} aria-hidden="true" />
          </Radio>
        ))}
      </div>
    </RadioGroup>
  );
}

function FormCaderno({ inicial, pastas, ia, aoMudarIa, aoFechar, aoCriar }: { inicial: Caderno; pastas: PastaCaderno[]; ia: EstadoIa | null; aoMudarIa: (e: EstadoIa) => void; aoFechar: () => void; aoCriar: (c: Caderno) => void }) {
  const [nome, setNome] = useState(inicial.nome);
  const modo = inicial.modo;
  const editando = inicial.id !== "";
  const naPagina = capaNaPagina(inicial.capaCena);
  const [capa, setCapa] = useState<CapaPintada>(() => (editando ? inicial.capa : { ...inicial.capa, desenho: motivoDe(crypto.randomUUID()) }));
  const [comCapa, setComCapa] = useState(true);
  const [folha, setFolha] = useState<FolhaNovo>("pautado");
  const [creme, setCreme] = useState(true);
  const [pastaId, setPastaId] = useState(inicial.pastaId);
  const [materiaId, setMateriaId] = useState("");
  useEffect(() => { if (inicial.id) void lerAssuntos().then((a) => setMateriaId(a.cadernos[inicial.id] ?? "")); }, [inicial.id]);
  // A página-capa guarda o motivo (o caderno só guarda a cor).
  useEffect(() => {
    if (!editando || !naPagina || modo !== "caderno") return;
    void api.listarPaginasCaderno(inicial.id).then((pgs) => { const c = capaDaPagina(pgs.find((p) => capaDaPagina(p))); if (c) setCapa(c); }, () => {});
  }, [editando, naPagina, modo, inicial.id]);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const mostrarCapa = modo === "caderno" && (editando || comCapa);
  // Sem nome também vale: a pessoa só quer começar a escrever.
  const nomeFinal = nome.trim() || (editando ? inicial.nome : t.form.nomeDeHoje[modo](new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long" })));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    setErro(null);
    setOcupado(true);
    try {
      if (!editando) {
        // A capa é a primeira página: entra antes da página que o caderno já traz.
        const cad = await api.salvarCaderno({ ...inicial, nome: nomeFinal, modo, capa: { tipo: capa.tipo, valor: capa.valor }, capaCena: modo === "infinito" ? "" : modo === "documento" ? CAPA_NA_PAGINA : comCapa ? CAPA_NA_PAGINA : SEM_CAPA, pastaId });
        if (materiaId) await ligarAssunto("cadernos", cad.id, materiaId).catch(() => {});
        // A primeira página já nasce com a folha escolhida; as próximas copiam dela.
        if (modo === "caderno") {
          const [pg] = await api.listarPaginasCaderno(cad.id);
          if (pg) await api.salvarPaginaCaderno({ ...pg, papel: { ...papelPadrao(), modelo: folha, corPapel: creme ? PAPEL_CREME : "" } });
        }
        if (comCapa && modo === "caderno") await criarPaginaCapa(cad, capa, nomeFinal, 0.5);
        // Quadro infinito: fundo de pontos, que ajuda a alinhar sem prender a escrita em linhas.
        if (modo === "infinito") {
          const [pg] = await api.listarPaginasCaderno(cad.id);
          if (pg) await api.salvarPaginaCaderno({ ...pg, papel: { ...papelPadrao(), modelo: "pontilhado", espacamento: 40 } });
        }
        // Documento de texto: a primeira página já é de texto.
        if (modo === "documento") {
          const [pg] = await api.listarPaginasCaderno(cad.id);
          if (pg) await api.salvarPaginaCaderno({ ...pg, papel: { ...papelPadrao(), texto: true } });
        }
        aoFechar();
        aoCriar(cad); // criou, já abre para escrever
      } else {
        await api.salvarCaderno({ ...inicial, nome: nomeFinal, capa: { tipo: capa.tipo, valor: capa.valor }, pastaId });
        await ligarAssunto("cadernos", inicial.id, materiaId).catch(() => {});
        // Capa já na página: troca o modelo da capa lá também, e o nome, se a pessoa não mexeu nela.
        if (naPagina) {
          const pg = (await api.listarPaginasCaderno(inicial.id)).find((p) => capaDaPagina(p));
          if (pg) {
            await api.salvarPaginaCaderno({ ...pg, papel: { ...(pg.papel as object), capa } });
            const med = medidaDe(pg.tamanho);
            if (nomeFinal !== inicial.nome) {
              const cena = lerCena(await api.carregarCenaCaderno(pg.id));
              if (cena.elementos.length && capaIntocada(cena, inicial.nome, med.largura, med.altura)) await api.salvarCenaCaderno(pg.id, serializarCena({ ...cena, elementos: [tituloDaCapa(nomeFinal, med.largura, med.altura)] }));
            }
          }
        }
        aoFechar();
      }
      avisarMudanca();
    } catch (err) {
      setErro(mensagem(err));
      setOcupado(false);
    }
  };

  return (
    <Form className="formulario" onSubmit={enviar}>
      <Campo rotulo={t.form.nome} valor={nome} aoMudar={setNome} autoFocus maximo={80} semDitado descricao={editando ? undefined : t.form.nomeAjuda} />
      {!editando && modo === "caderno" && (
        <>
          <Segmentado rotulo={t.form.folha} valor={folha} aoMudar={(v) => setFolha(v as FolhaNovo)} opcoes={FOLHAS_NOVO.map((f) => ({ valor: f, nome: t.folha.modelos[f] }))} />
          <Segmentado rotulo={t.form.corPapel} valor={creme ? "creme" : "branco"} aoMudar={(v) => setCreme(v === "creme")} opcoes={[{ valor: "creme", nome: t.form.papelCreme }, { valor: "branco", nome: t.form.papelBranco }]} />
          <Interruptor rotulo={t.form.comCapa} ligado={comCapa} aoMudar={setComCapa} />
        </>
      )}
      {mostrarCapa && (
        <div className="capa-escolha">
          <span className="estante-capa" aria-hidden="true">
            <span className="estante-miolo" />
            <span className="estante-pano" style={estiloCapa(capa)}>
              {editando && !naPagina && temCapaCena(inicial.capaCena) ? <RenderCapaCena cena={lerCenaCapa(inicial.capaCena)} /> : <><PanoCapa desenho={capa.tipo !== "cor" ? "" : capa.desenho ?? motivoDe(inicial.id)} /><b style={letraDaEtiqueta(nomeFinal)}>{nomeFinal}</b></>}
            </span>
          </span>
          <EscolherCapa capa={capa} aoMudar={setCapa} ia={ia} aoMudarIa={aoMudarIa} />
        </div>
      )}
      {modo !== "caderno" && <div className="campo"><span className="campo-rotulo">{t.form.corNome}</span><CoresCapa valor={capa.valor} aoMudar={(valor) => setCapa({ tipo: "cor", valor })} /></div>}
      <EscolherMateria valor={materiaId} aoMudar={setMateriaId} />
      {pastas.length > 0 && (
        <div className="campo">
          <label className="campo-rotulo" htmlFor="caderno-pasta">{t.form.pasta}</label>
          <select id="caderno-pasta" className="entrada-texto sozinha" value={pastaId} onChange={(e) => setPastaId(e.target.value)}>
            <option value="">{t.form.semPasta}</option>
            {pastas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
      )}
      <Aviso>{erro}</Aviso>
      <div className="janela-acoes">
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" type="submit" isDisabled={ocupado}>{editando ? t.form.salvarMudancas : t.form.salvar}</Button>
      </div>
    </Form>
  );
}

/** Cria a página-capa (folha com o modelo da capa e o nome escrito nela). */
async function criarPaginaCapa(cad: Caderno, capa: CapaPintada, nome: string, ordem: number, cena?: Cena): Promise<PaginaCaderno> {
  const med = TAMANHOS.a4;
  const pg = await api.salvarPaginaCaderno({ id: "", cadernoId: cad.id, ordem, tamanho: "a4", papel: { ...papelPadrao(), capa }, titulo: "", marcado: false, criadoEm: 0 });
  await api.salvarCenaCaderno(pg.id, serializarCena(cena ?? { elementos: [tituloDaCapa(nome, med.largura, med.altura)] }));
  return pg;
}

function FormPasta({ inicial, aoFechar }: { inicial: PastaCaderno; aoFechar: () => void }) {
  const [nome, setNome] = useState(inicial.nome);
  const [cor, setCor] = useState<string>(inicial.cor && inicial.cor in CORES_PASTA ? inicial.cor : "areia");
  const [erro, setErro] = useState<string | null>(null);
  const editando = inicial.id !== "";
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    try {
      await api.salvarPastaCaderno({ ...inicial, nome, cor });
      avisarMudanca();
      aoFechar();
    } catch (err) {
      setErro(mensagem(err));
    }
  };
  return (
    <Form className="formulario" onSubmit={enviar}>
      <Campo rotulo={t.pasta.nome} valor={nome} aoMudar={setNome} autoFocus maximo={60} semDitado />
      <RadioGroup className="campo" value={cor} onChange={setCor} orientation="horizontal">
        <Label className="campo-rotulo">{t.pasta.cor}</Label>
        <div className="caderno-pasta-cores">
          {NOMES_COR_PASTA.map((c) => (
            <Radio key={c} value={c} className="cor-opcao" aria-label={t.pasta.cores[c]}>
              <span className="etiqueta-cor grande" style={{ background: CORES_PASTA[c] }} aria-hidden="true" />
            </Radio>
          ))}
        </div>
      </RadioGroup>
      <Aviso>{erro}</Aviso>
      <div className="janela-acoes">
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" type="submit">{editando ? t.pasta.salvarMudancas : t.pasta.salvar}</Button>
      </div>
    </Form>
  );
}

// ---------- Caderno aberto: visor do modo caderno com as folhas ----------
// (As folhas — pautado, quadriculado... — são reais; o desenho à mão com
// caneta chega na etapa seguinte.)

/** Cor de paleta → hex (tema claro). Papel/linha sem cor usam o padrão. */
const HEX_ETIQUETA: Record<string, string> = {
  musgo: "#5b7a4c", mar: "#2e7a80", ceu: "#44709f", lavanda: "#7c68a8",
  rosa: "#a95b7f", terra: "#94603d", areia: "#8f7738", cinza: "#6f747c",
};
/** Resolve uma cor da folha: hex livre (#rrggbb), nome da paleta, ou padrão. */
function resolverCorFolha(valor: string, padrao: string): string {
  if (!valor) return padrao;
  if (valor.startsWith("#")) return valor;
  return HEX_ETIQUETA[valor] ?? padrao;
}
/** Aplica opacidade a uma cor #rrggbb, virando rgba(); 1 mantém como está. */
function corComAlfa(base: string, alfa: number): string {
  if (alfa >= 1) return base;
  const m = /^#([0-9a-fA-F]{6})$/.exec(base);
  if (!m) return base;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, alfa).toFixed(2)})`;
}
function coresDaFolha(papel: Papel): CoresPapel {
  return {
    fundo: corComAlfa(resolverCorFolha(papel.corPapel, "#ffffff"), papel.opacPapel ?? 1),
    linha: corComAlfa(resolverCorFolha(papel.corLinha, "#c9ccd4"), papel.opacLinha ?? 1),
  };
}
function folhaDe(pagina: PaginaCaderno): Papel {
  return { ...papelPadrao(), ...((pagina.papel as Partial<Papel>) || {}) };
}
/** Limites do tamanho personalizado, em px de referência (96 dpi). */
const CUSTOM_MIN = 300, CUSTOM_MAX_LARG = 1360, CUSTOM_MAX_ALT = 1900;
function medidaDe(tamanho: string) {
  if (ehInfinito(tamanho)) return medidaInfinito(tamanho);
  if (tamanho.startsWith("custom:")) {
    const m = /^custom:(\d+)x(\d+)$/.exec(tamanho);
    if (m) return {
      largura: Math.min(CUSTOM_MAX_LARG, Math.max(CUSTOM_MIN, +m[1])),
      altura: Math.min(CUSTOM_MAX_ALT, Math.max(CUSTOM_MIN, +m[2])),
    };
  }
  return TAMANHOS[tamanho as keyof typeof TAMANHOS] ?? TAMANHOS.a4;
}

/** Cores favoritas que já vêm marcadas (a pessoa troca e adiciona as suas). */
const CORES_PADRAO = ["#1f2937", "#2563eb", "#dc2626", "#16a34a", "#9333ea", "#ea580c", "#0891b2", "#ca8a04"];
function lerFavoritos(): string[] {
  try {
    const s = localStorage.getItem("caderno-cores-favoritas");
    if (s) { const v = JSON.parse(s); if (Array.isArray(v) && v.length) return v; }
  } catch { /* usa o padrão */ }
  return CORES_PADRAO;
}

/** Limites do zoom das páginas (pinça com dois dedos ou Ctrl + roda). */
const ZOOM_MIN = 0.5, ZOOM_MAX = 4;
/** No quadro infinito dá para afastar mais, para ver o quadro inteiro. */
const ZOOM_MIN_INFINITO = 0.15;
const limitarZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/** O que foi copiado no caderno (Ctrl+C): fica no Órbita, para colar em qualquer página. */
let areaDeCopia: { els: Elemento[]; pid: string; colagens: number; texto?: string; tamanho?: number } | null = null;
/** Marca na área de transferência quando só dá para mandar texto (Ctrl + C): o desenho fica no Órbita. */
const MARCA_COPIA = "[desenho copiado no caderno do Órbita]";

/**
 * A imagem do que foi selecionado, com fundo transparente, para colar em outros apps.
 * Uma imagem sozinha vai com os bytes dela (do jeito que está, sem fundo se não tiver).
 */
async function pngDosElementos(els: Elemento[], imagemUrl: (id: string) => string | undefined): Promise<Blob | null> {
  if (els.length === 1 && els[0].tipo === "imagem" && !els[0].rot) {
    const u = imagemUrl(els[0].anexoId);
    if (!u) return null;
    const b = await (await fetch(u)).blob();
    if (b.type === "image/png") return b;
    // O sistema só aceita PNG: converte sem mexer na transparência.
    const img = await carregarImagem(u);
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return new Promise((ok) => c.toBlob(ok, "image/png"));
  }
  const desenhaveis = els.filter((e) => e.tipo !== "texto");
  const lim = limitesDe(desenhaveis, MEDIDA.altura, MEDIDA.largura);
  if (!lim || !desenhaveis.length) return null;
  const folga = 6, k = 2;
  const caixa = document.createElement("div");
  const raiz = createRoot(caixa);
  flushSync(() => raiz.render(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${lim.x - folga} ${lim.y - folga} ${lim.largura + folga * 2} ${lim.altura + folga * 2}`}
      width={(lim.largura + folga * 2) * k} height={(lim.altura + folga * 2) * k}>
      <DesenhoEstatico elementos={desenhaveis} imagemUrl={imagemUrl} />
    </svg>,
  ));
  const svg = caixa.innerHTML;
  raiz.unmount();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = await carregarImagem(url);
    const c = document.createElement("canvas"); c.width = img.naturalWidth || (lim.largura + folga * 2) * k; c.height = img.naturalHeight || (lim.altura + folga * 2) * k;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** O texto das caixas de texto selecionadas (para colar como texto em outros apps). */
function textoDosElementos(els: Elemento[]): string {
  const d = document.createElement("div");
  return els.filter((e): e is Texto => e.tipo === "texto").map((e) => { d.innerHTML = e.texto; return d.innerText.trim(); }).filter(Boolean).join("\n\n");
}

/** Opções das ferramentas (barra de contexto), guardadas no aparelho. */
interface OpcoesCaderno {
  /** Desenhar e segurar parado no fim: o traço vira forma perfeita. */
  segurarForma: boolean;
  /** Marca-texto sai sempre reto (do começo ao fim do traço). */
  marcaReto: boolean;
  /** Rabiscar em zigue-zague por cima da escrita apaga o que está embaixo. */
  rabiscarApaga: boolean;
  /** A borracha só apaga o marca-texto. */
  borrachaSoMarca: boolean;
  /** Depois de apagar, volta para a ferramenta de antes. */
  borrachaVolta: boolean;
  corLaser: string;
}
const CORES_LASER = ["#ef4444", "#2563eb", "#16a34a", "#f59e0b"];
const OPCOES_PADRAO: OpcoesCaderno = { segurarForma: true, rabiscarApaga: true, marcaReto: false, borrachaSoMarca: false, borrachaVolta: false, corLaser: CORES_LASER[0] };
function lerOpcoes(): OpcoesCaderno {
  try { const s = localStorage.getItem("caderno-opcoes"); if (s) return { ...OPCOES_PADRAO, ...JSON.parse(s) }; } catch { /* padrão */ }
  return OPCOES_PADRAO;
}
/** Três espessuras salvas por ferramenta (fina, média, grossa), em px de referência. */
const ESPESSURAS_PADRAO: Record<Ferramenta, number[]> = {
  caneta: [2, 3.5, 6], lapis: [1.6, 2.6, 4.5], pincel: [4, 7, 13], marcatexto: [10, 16, 26], borracha: [10, 18, 36],
};
const ESPESSURAS_FORMA = [2, 3, 6];
function lerEspessuras(): Record<string, number[]> {
  try {
    const s = localStorage.getItem("caderno-espessuras");
    if (s) { const v = JSON.parse(s); if (v && typeof v === "object") return { ...ESPESSURAS_PADRAO, forma: ESPESSURAS_FORMA, ...v }; }
  } catch { /* padrão */ }
  return { ...ESPESSURAS_PADRAO, forma: ESPESSURAS_FORMA };
}
const FERRAMENTAS_TRACO: FerramentaUI[] = ["caneta", "lapis", "pincel", "marcatexto", "borracha"];
/** Cores pastel das notas adesivas (a primeira é o padrão). */
const FUNDOS_NOTA = ["#fff3b0", "#ffd6e0", "#d9f2d0", "#cfe8ff", "#e6d9ff", "#ffe0c2"];

/** Régua: uma guia (segmento) para desenhar reto. Em px de referência. */
type Regua = { x1: number; y1: number; x2: number; y2: number; op?: number };
type UnidadeRegua = "cm" | "mm";
/** Pixels por centímetro (as medidas da página são px a 96 dpi). */
const PX_CM = 96 / 2.54;
const LIMIAR_REGUA = 46; // px de referência: perto da régua, o traço gruda nela
function projetarNaRegua(px: number, py: number, r: Regua): { x: number; y: number } {
  const dx = r.x2 - r.x1, dy = r.y2 - r.y1;
  const comp = dx * dx + dy * dy || 1;
  const t = ((px - r.x1) * dx + (py - r.y1) * dy) / comp;
  return { x: r.x1 + t * dx, y: r.y1 + t * dy };
}
function distDaRegua(px: number, py: number, r: Regua): number {
  const p = projetarNaRegua(px, py, r);
  return Math.hypot(px - p.x, py - p.y);
}

/** Número aproximado de linhas de um conteúdo HTML (parágrafos e quebras). */
const linhasDeHtml = (html: string) => Math.max(1, (html.match(/<(p|br|div)\b/gi)?.length ?? 1));
/** Altura estimada de uma caixa de texto (em px de referência), pelas linhas. */
const alturaTextoEstim = (t: Texto) => linhasDeHtml(t.texto) * t.tamanho * 1.4;
/** Tamanho real de cada caixa de texto, medido na tela (px de referência). A
 *  seleção usa isso para a borda tracejada abraçar o texto, não a largura máxima. */
const medidasTexto = new Map<string, { l: number; a: number }>();
const MEDIDA: MedidaTexto = {
  altura: (t) => medidasTexto.get(t.id)?.a ?? alturaTextoEstim(t),
  largura: (t) => medidasTexto.get(t.id)?.l ?? t.largura,
};
/** O conteúdo HTML está vazio (só tags, sem texto)? */
const textoVazio = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";

/** Extensões do editor da caixa: as mesmas do editor completo de texto. */
const extensoesCaixa = extensoesBase();

/** Fontes oferecidas na caixa ("" = padrão do app). */
// Padrão do tema primeiro; depois todas as fontes do app (as mesmas da Aparência).
/** Fonte da caixa de texto. "cursiva": a da palavra corrigida pelo corretor da escrita à mão. */
const fonteCss = (f?: string) => (f === "cursiva" ? '"Caveat Variable", Caveat, cursive' : f && f in FONTES ? FONTES[f as keyof typeof FONTES].css : "var(--fonte-texto)");
const ALINHAR_CSS: Record<AlinharTexto, "left" | "center" | "right"> = { esquerda: "left", centro: "center", direita: "right" };

/** Lista vazia estável (evita re-render das páginas sem seleção). */
const vazio: string[] = [];
/** O texto de um HTML, sem as marcas (parágrafos viram espaços). */
const textoLiso = (html: string) => new DOMParser().parseFromString(html.replace(/<(\/(p|div|li|h\d)|br)\b/gi, " $&"), "text/html").body.textContent ?? "";
/** Cena vazia estável (página ainda carregando): não refaz o desenho à toa. */
const CENA_VAZIA: Cena = cenaVazia();

/** Lê um arquivo/blob como base64 (sem o prefixo data:). */
const blobParaBase64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] ?? "");
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});
/** Descobre o tamanho natural (px) de uma imagem em blob. */
const tamanhoImagem = (b: Blob) => new Promise<{ w: number; h: number }>((res) => {
  const u = URL.createObjectURL(b);
  const im = new Image();
  im.onload = () => { res({ w: im.naturalWidth || 4, h: im.naturalHeight || 3 }); URL.revokeObjectURL(u); };
  im.onerror = () => { res({ w: 4, h: 3 }); URL.revokeObjectURL(u); };
  im.src = u;
});
const extDeMime = (t: string) => (t.includes("png") ? "png" : t.includes("gif") ? "gif" : t.includes("webp") ? "webp" : t.includes("svg") ? "svg" : "jpg");
const TAM_TEXTO_PADRAO = 28; // px de referência
const LARGURA_TEXTO_PADRAO = 300; // px de referência
function lerTamTexto(): number {
  try { const s = localStorage.getItem("caderno-tam-texto"); if (s) { const n = Number(s); if (n >= 12 && n <= 80) return n; } } catch { /* padrão */ }
  return TAM_TEXTO_PADRAO;
}

type AjusteForma = { tipo: TipoForma; espessura: number };
function lerAjusteForma(): AjusteForma {
  try {
    const s = localStorage.getItem("caderno-forma");
    if (s) { const v = JSON.parse(s); if (v && TIPOS_FORMA.includes(v.tipo) && typeof v.espessura === "number") return v.tipo === "seta" ? { ...v, tipo: "reta" } : v; }
  } catch { /* padrão */ }
  return { tipo: "retangulo", espessura: 3 };
}

type AjusteTraco = { tamanho: number; afinar: number; alisar: number; opacidade: number };
function ajustesPadrao(): Record<Ferramenta, AjusteTraco> {
  const o = {} as Record<Ferramenta, AjusteTraco>;
  (Object.keys(FERRAMENTAS) as Ferramenta[]).forEach((f) => (o[f] = { tamanho: FERRAMENTAS[f].tamanho, afinar: FERRAMENTAS[f].afinar, alisar: FERRAMENTAS[f].alisar, opacidade: FERRAMENTAS[f].opacidade }));
  return o;
}
/** Lê os ajustes salvos (estabilização e pressão por ferramenta). */
function lerAjustes(): Record<Ferramenta, AjusteTraco> {
  try {
    const s = localStorage.getItem("caderno-ajustes-traco");
    if (s) return { ...ajustesPadrao(), ...JSON.parse(s) };
  } catch { /* sem armazenamento: usa o padrão */ }
  return ajustesPadrao();
}

/** Desenha a folha (o papel) num tamanho dado, pela SVG do pacote. */
/** A folha de uma página; a página-capa guarda o modelo da capa em `capa`. */
type PapelPagina = Papel & { capa?: CapaPintada; texto?: boolean; lugares?: Lugar[]; fotos?: string[] };
/** A cor do papel de uma página (na capa, a cor não importa: ela cobre a folha toda). */
const papelDaPagina = (pg: PaginaCaderno) => resolverCorFolha(folhaDe(pg).corPapel, "#ffffff");
/** Página de texto (editor no estilo do Pages/Word, com o desenho por cima). */
const ehPaginaTexto = (pg: PaginaCaderno | undefined) => !!(pg?.papel as PapelPagina | null | undefined)?.texto;
const capaDaPagina = (pg: PaginaCaderno | undefined): CapaPintada | undefined => (pg?.papel as PapelPagina | null | undefined)?.capa;
/** A página que serve de modelo de folha para uma nova: a de referência; se ela for a capa, a primeira página comum. */
const modeloDeFolha = (ref: PaginaCaderno | undefined, todas: PaginaCaderno[]): PaginaCaderno | undefined =>
  (ref && capaDaPagina(ref) ? todas.find((p) => !capaDaPagina(p)) ?? ref : ref);
/** Folhas que o caderno novo oferece. A pautada creme é o começo: lembra papel de verdade e ajuda a escrita a ficar reta. */
const FOLHAS_NOVO = ["pautado", "liso", "quadriculado", "pontilhado"] as const;
type FolhaNovo = (typeof FOLHAS_NOVO)[number];
const PAPEL_CREME = "#fbf5e6";

/** O texto de um HTML simples, com uma quebra por parágrafo, item e título. */
function textoDeHtml(html: string): string {
  const semMarcas = html.replace(/<(br|\/p|\/li|\/h[1-6]|\/div|\/tr|\/blockquote)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "");
  const t = document.createElement("textarea");
  t.innerHTML = semMarcas;
  return t.value.replace(/\n{3,}/g, "\n\n").trim();
}
/** Todo o texto digitado de uma página: o texto da página e as caixas, de cima para baixo. */
function textoDaCena(c: Cena | undefined): string {
  const partes: string[] = [];
  if (c?.documento) partes.push(textoDeHtml(c.documento));
  const caixas = (c?.elementos ?? []).filter((e): e is Texto => e.tipo === "texto").sort((a, b) => a.y - b.y || a.x - b.x);
  for (const tx of caixas) { const v = textoDeHtml(tx.texto); if (v) partes.push(v); }
  return partes.filter(Boolean).join("\n\n");
}
/** Um recorte com fundo transparente, posto sobre a cor do papel (senão a IA vê letra preta em fundo preto). */
async function sobrePapel(png: Blob, papel: string): Promise<string> {
  const u = URL.createObjectURL(png);
  try {
    const img = await carregarImagem(u);
    const c = document.createElement("canvas"), folga = 24;
    c.width = img.naturalWidth + folga * 2; c.height = img.naturalHeight + folga * 2;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = papel; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, folga, folga);
    return c.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(u);
  }
}
const blobParaDataUrl = (b: Blob) => new Promise<string>((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => erro(r.error); r.readAsDataURL(b); });

function Folha({ papel, tamanho, className, imagemUrl }: { papel: Papel; tamanho: string; className?: string; imagemUrl?: (id: string) => string | undefined }) {
  const capa = (papel as PapelPagina).capa;
  // Folha própria (página de PDF ou imagem importada): a imagem é o fundo da página.
  if (papel.modelo === "proprio" && papel.anexoId) {
    const m = medidaDe(tamanho);
    const url = imagemUrl?.(papel.anexoId);
    return (
      <div className={`${className ?? ""} caderno-folha-propria`} style={{ aspectRatio: `${m.largura} / ${m.altura}`, backgroundColor: "#ffffff" }}>
        {url && <img src={url} alt="" draggable={false} />}
      </div>
    );
  }
  // A imagem da folha só é refeita quando o papel ou o tamanho mudam de
  // verdade (a chave em texto evita refazer a cada re-render, ex.: trocar a cor).
  const chave = `${tamanho}|${JSON.stringify(papel)}`;
  const { uri, fundo, med, azulejo } = useMemo(() => {
    const m = medidaDe(tamanho);
    const cores = coresDaFolha(papel);
    // O quadro infinito é enorme: em vez da folha inteira, um azulejo que se repete.
    const az = ehInfinito(tamanho) ? azulejoPapel(papel, cores) : null;
    if (az) return { uri: az.uri, fundo: cores.fundo, med: m, azulejo: `${(az.lado / m.largura) * 100}% ${(az.lado / m.altura) * 100}%` };
    return { azulejo: "", uri: papelDataUri(papel, m.largura, m.altura, cores), fundo: cores.fundo, med: m };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  if (capa) return <div className={className} style={{ aspectRatio: `${med.largura} / ${med.altura}`, ...estiloCapa(capa) }}>{capa.desenho !== undefined && <PanoCapa desenho={capa.desenho} />}</div>;
  return <div className={className} style={{ aspectRatio: `${med.largura} / ${med.altura}`, backgroundImage: `url("${uri}")`, backgroundSize: azulejo || "100% 100%", backgroundColor: fundo }} />;
}

/** Tablet ou celular (iPad inclusive, que se apresenta como Mac com toque).
 *  Neles, "escrever só com a caneta" já começa ligado. Notebook com tela de
 *  toque (Windows) não entra: lá o dedo pode continuar riscando. */
function ehTabletOuCelular(): boolean {
  if (typeof navigator === "undefined" || !(navigator.maxTouchPoints > 0)) return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod|Android|Mobile|Tablet/i.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

/** Onde entra a página nova. */
type OndeNova = "antes" | "depois" | "fim";
/** A folha sem a capa (a página nova nunca herda a capa da primeira página). */
function semCapa(p: Papel): Papel {
  // A capa, os lugares e as fotos de origem são da página, não da folha.
  const { capa: _capa, lugares: _lugares, fotos: _fotos, ...resto } = p as PapelPagina;
  // A folha própria (PDF importado) é daquela página só: a página nova volta à folha lisa.
  if (resto.modelo === "proprio") return { ...(resto as Papel), modelo: "liso", anexoId: "" };
  return resto as Papel;
}

/** Toque "de palma": área de contato grande (diâmetro, px). Nunca rola nem dá zoom.
 *  Era 30, e o dedo de muita gente no iPad passava disso: a pinça não funcionava. */
const PALMA_PX = 130;
/** Logo depois de escrever com a caneta (mão apoiada), um toque já conta como palma a
 *  partir deste tamanho. Fora disso, o polegar (que encosta mais que os outros dedos)
 *  continua valendo para a pinça. */
const PALMA_ESCREVENDO_PX = 70;
const ESCREVENDO_MS = 4000;
/** Sem movimento suave: baixo estímulo ligado ou "reduzir movimento" no sistema. */
const semMovimento = () =>
  document.documentElement.dataset.baixoEstimulo === "true" ||
  (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
/** Depois que a caneta levanta, o dedo continua ignorado por este tempo (ms). */
const CANETA_PAUSA_MS = 600;
/** Quanto do espaço depois da última página é preciso puxar para criar outra. */
const LIMIAR_PUXAR = 0.85;
const tamanhoDoToque = (tq: Touch) => Math.max(tq.radiusX || 0, tq.radiusY || 0) * 2;
const ehCanetaToque = (tq: Touch) => (tq as Touch & { touchType?: string }).touchType === "stylus";

function CadernoAberto({ caderno, abas, aoTrocar, aoFecharAba, aoFechar }: { caderno: Caderno; abas: Caderno[]; aoTrocar: (c: Caderno) => void; aoFecharAba: (id: string) => void; aoFechar: () => void }) {
  useEntrarImersivo();
  const [paginas, setPaginas] = useState<PaginaCaderno[]>([]);
  const [selId, setSelId] = useState<string>("");
  // Visão das páginas (miniaturas, marcadores, nomes) e o menu de adicionar página.
  const [visaoPaginas, setVisaoPaginas] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [editor, setEditor] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  // Desenho: ferramenta, cor e grossura ativas; cenas e histórico por página.
  const [ferramenta, setFerramenta] = useState<FerramentaUI>(caderno.modo === "documento" ? "texto" : "caneta");
  const ferramentaRef = useRef(ferramenta);
  ferramentaRef.current = ferramenta;
  const ehTexto = ferramenta === "texto" || ferramenta === "nota";
  const ehSelecao = ferramenta === "laco" || ferramenta === "selecao";
  const fTraco: Ferramenta = FERRAMENTAS_TRACO.includes(ferramenta) ? (ferramenta as Ferramenta) : "caneta";
  // Texto: negrito já ligado nas caixas novas (escolha da barra de texto).
  const [negritoTexto, setNegritoTexto] = useState(() => lerPref("caderno-texto-negrito") === "1");
  const mudarNegritoTexto = (v: boolean) => { setNegritoTexto(v); gravarPref("caderno-texto-negrito", v ? "1" : "0"); };
  // Onde a barra de formatação do texto em edição aparece (dentro da barra de ferramentas).
  const [slotTexto, setSlotTexto] = useState<HTMLDivElement | null>(null);
  // Painel lateral (Páginas, IA, Biblioteca): fica lembrado neste aparelho.
  const [painel, setPainelBruto] = useState<AbaPainel | null>(() => { const v = lerPref("caderno-painel"); return v === "paginas" || v === "ia" || v === "fontes" || v === "biblioteca" ? v : null; });
  const setPainel = (p: AbaPainel | null) => { setPainelBruto(p); gravarPref("caderno-painel", p ?? ""); };
  const [ladoPainel, setLadoPainelBruto] = useState<"esquerda" | "direita">(() => (lerPref("caderno-painel-lado") === "direita" ? "direita" : "esquerda"));
  const setLadoPainel = (l: "esquerda" | "direita") => { setLadoPainelBruto(l); gravarPref("caderno-painel-lado", l); };
  const [modoBorracha, setModoBorracha] = useState<ModoBorracha>(() => (lerPref("caderno-borracha-modo") === "objeto" ? "objeto" : "pedaco"));
  const mudarModoBorracha = (m: ModoBorracha) => { setModoBorracha(m); gravarPref("caderno-borracha-modo", m); };
  // Seleção: "acrescentar" faz cada toque somar à seleção (o Shift do toque).
  const [acrescentar, setAcrescentar] = useState(false);
  // Configurações do caderno (engrenagem).
  const [configAberta, setConfigAberta] = useState(false);
  const [lateralPref, setLateral] = useState(() => lerPref("caderno-rolagem") === "lateral");
  // No quadro infinito não há páginas para virar: rola livre para os dois lados.
  const lateral = lateralPref && caderno.modo !== "infinito";
  const mudarLateral = (v: boolean) => { setLateral(v); gravarPref("caderno-rolagem", v ? "lateral" : "vertical"); };
  const [unidadeRegua, setUnidadeRegua] = useState<UnidadeRegua>(() => (lerPref("caderno-regua-unidade") === "mm" ? "mm" : "cm"));
  const mudarUnidadeRegua = (u: UnidadeRegua) => { setUnidadeRegua(u); gravarPref("caderno-regua-unidade", u); };
  const [zoom, setZoom] = useState(1);
  const [encaixe, setEncaixe] = useState<Encaixe>(() => {
    const v = lerPref("caderno-encaixe");
    return v === "largura" || v === "pagina" ? v : ENCAIXE_PADRAO;
  });
  const mudarEncaixe = (v: Encaixe) => { setEncaixe(v); gravarPref("caderno-encaixe", v); };
  const [gestosLigados, setGestosLigados] = useState(() => lerPref("caderno-gestos") !== "0");
  const mudarGestos = (v: boolean) => { setGestosLigados(v); gravarPref("caderno-gestos", v ? "1" : "0"); };
  // Tela limpa: esconde as barras (quatro dedos ou o botão; Esc volta).
  const [telaLimpa, setTelaLimpa] = useState(false);
  // Apresentar: só a página na tela (sem barras), inteira, com o laser. Para projetar ou mostrar a alguém.
  const [apresentando, setApresentando] = useState(false);
  const antesDeApresentar = useRef<FerramentaUI>("caneta");
  const recado = useRecado();
  // Tema próprio do caderno (opcional): as cores valem só dentro desta tela.
  const temaCaderno = useTemaCaderno();
  // Exportar: as páginas pedidas são desenhadas fora da tela, no tamanho real, e medidas.
  const [exportando, setExportando] = useState<{ ids: string[]; pronto: (p: PaginaMedida[]) => void; erro: (e: unknown) => void } | null>(null);
  const caixaExportar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!exportando) return;
    let vivo = true;
    void (async () => {
      try {
        await document.fonts.ready;
        const raiz = caixaExportar.current;
        if (!raiz) throw new Error("exportar");
        // Espera as imagens (fotos, capas de arte) ficarem prontas para desenhar.
        const fontes = Array.from(raiz.querySelectorAll("image, img")).map((el) => el.getAttribute("href") ?? (el as HTMLImageElement).currentSrc ?? "").filter(Boolean);
        await Promise.all(fontes.map((src) => { const i = new Image(); i.src = src; return i.decode().catch(() => undefined); }));
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        if (!vivo) return;
        const medidas: PaginaMedida[] = [];
        for (const el of Array.from(raiz.querySelectorAll<HTMLElement>(".caderno-mini-miolo"))) {
          const r = el.getBoundingClientRect();
          const w = Number(el.dataset.largura), h = Number(el.dataset.altura);
          medidas.push(medir(el, { x: r.left, y: r.top, largura: r.width, altura: r.height }, r.width / w || 1, w, h));
        }
        exportando.pronto(medidas);
      } catch (e) {
        exportando.erro(e);
      } finally {
        if (vivo) setExportando(null);
      }
    })();
    return () => { vivo = false; };
  }, [exportando]);
  const medirParaExportar = (ids: string[]) => new Promise<PaginaMedida[]>((pronto, erro) => setExportando({ ids, pronto, erro }));
  const [tamTexto, setTamTexto] = useState<number>(lerTamTexto);
  const [editandoTexto, setEditandoTexto] = useState("");
  const mudarTamTexto = (n: number) => {
    setTamTexto(n);
    try { localStorage.setItem("caderno-tam-texto", String(n)); } catch { /* ignora */ }
  };
  const [ajusteForma, setAjusteForma] = useState<AjusteForma>(lerAjusteForma);
  const mudarForma = (patch: Partial<AjusteForma>) => {
    if (patch.espessura != null && Math.abs(patch.espessura - ajusteForma.espessura) > 0.01) trocarEspessuraSalva("forma", ajusteForma.espessura, patch.espessura);
    setAjusteForma((a) => {
      const novo = { ...a, ...patch };
      try { localStorage.setItem("caderno-forma", JSON.stringify(novo)); } catch { /* ignora */ }
      return novo;
    });
  };
  // Seleção por laço: ids selecionados e em qual página.
  const [selIds, setSelIds] = useState<string[]>([]);
  const [selPid, setSelPid] = useState("");
  const limparSelecao = () => { setSelIds([]); setSelPid(""); };
  // Três tintas à mão na margem. O marca-texto tem as dele, para não sair preto por cima da escrita.
  const [tintasCaneta, setTintasCaneta] = useState(() => lerTintas("tinta"));
  const [tintasMarca, setTintasMarca] = useState(() => lerTintas("marca"));
  const ehMarca = ferramenta === "marcatexto";
  const tintas = ehMarca ? tintasMarca : tintasCaneta;
  // Enquanto a pessoa arrasta no seletor de cor, só a prévia muda.
  const [corPrevia, setCorPrevia] = useState<string | null>(null);
  const cor = corPrevia ?? tintas.cores[tintas.atual];
  const [favoritos, setFavoritos] = useState<string[]>(lerFavoritos);
  // "Escrever só com a caneta" (rejeição da palma): com ela ligada, o dedo
  // nunca risca — um dedo rola, dois dedos fazem pinça. Liga sozinha na
  // primeira vez que uma caneta aparece (em qualquer aparelho); a pessoa pode
  // desligar nas configurações, e aí fica desligada. (Quem já tinha usado a
  // Apple Pencil antes desta opção existir começa com ela ligada.)
  const [soCaneta, setSoCaneta] = useState<boolean>(() => {
    const v = lerPref("caderno-so-caneta");
    if (v === "1" || v === "0") return v === "1";
    return lerPref("caderno-caneta-vista") === "1" || ehTabletOuCelular();
  });
  // Cadeado "Travar a folha": o toque não rola nem dá zoom (só a caneta escreve).
  const [travada, setTravada] = useState(() => lerPref("caderno-trava") === "1");
  const mudarTravada = (v: boolean) => { setTravada(v); gravarPref("caderno-trava", v ? "1" : "0"); };
  const soCanetaEfetivo = soCaneta || travada;
  const mudarSoCaneta = (v: boolean) => { setSoCaneta(v); gravarPref("caderno-so-caneta", v ? "1" : "0"); };
  const marcarCaneta = useCallback(() => {
    setSoCaneta((atual) => {
      if (atual || lerPref("caderno-so-caneta") !== null) return atual; // a pessoa já escolheu
      gravarPref("caderno-so-caneta", "1");
      return true;
    });
  }, []);
  // Dois dedos na tela (pinça) ou mais: ninguém desenha até todos saírem.
  const multiToque = useRef(false);
  const usarCor = (c: string) => {
    setCorPrevia(null);
    const novas = comCor(tintas, c);
    (ehMarca ? setTintasMarca : setTintasCaneta)(novas);
    gravarTintas(ehMarca ? "marca" : "tinta", novas);
    setFavoritos((f) => {
      if (f.includes(c)) return f;
      const novo = [c, ...f].slice(0, 14);
      try { localStorage.setItem("caderno-cores-favoritas", JSON.stringify(novo)); } catch { /* ignora */ }
      return novo;
    });
  };
  const [ajustes, setAjustes] = useState<Record<Ferramenta, AjusteTraco>>(lerAjustes);
  const [opcoes, setOpcoes] = useState<OpcoesCaderno>(lerOpcoes);
  const mudarOpcoes = (p: Partial<OpcoesCaderno>) => setOpcoes((o) => { const n = { ...o, ...p }; gravarPref("caderno-opcoes", JSON.stringify(n)); return n; });
  const [espessuras, setEspessuras] = useState<Record<string, number[]>>(lerEspessuras);
  /** Troca uma das três espessuras salvas: a mais perto do valor antigo vira o novo. */
  const trocarEspessuraSalva = (f: string, antigo: number, novo: number) => setEspessuras((e) => {
    const lista = [...(e[f] ?? [])];
    if (!lista.length || lista.some((v) => Math.abs(v - novo) < 0.01)) return e;
    let i = 0;
    lista.forEach((v, k) => { if (Math.abs(v - antigo) < Math.abs(lista[i] - antigo)) i = k; });
    lista[i] = novo;
    const n = { ...e, [f]: lista };
    gravarPref("caderno-espessuras", JSON.stringify(n));
    return n;
  });
  // A ferramenta de antes da borracha (para "voltar à ferramenta" depois de apagar).
  const antesDaBorracha = useRef<FerramentaUI>("caneta");
  // A última ferramenta de escrever (caneta, lápis, pincel ou marca-texto): o botão de escrita da barra volta para ela.
  const [ultimaEscrita, setUltimaEscrita] = useState<Escrita>(() => { const v = lerPref("caderno-escrita") as Escrita; return ESCRITAS.includes(v) ? v : "caneta"; });
  const [ultimaSelecao, setUltimaSelecao] = useState<"laco" | "selecao">(() => (lerPref("caderno-selecionar") === "selecao" ? "selecao" : "laco"));
  const escolherFerramenta = (f: FerramentaUI) => {
    if (f === "borracha" && ferramenta !== "borracha") antesDaBorracha.current = ferramenta;
    if (f === "laco" || f === "selecao") { setUltimaSelecao(f); gravarPref("caderno-selecionar", f); }
    if (ehEscrita(f) && f !== ultimaEscrita) { setUltimaEscrita(f); gravarPref("caderno-escrita", f); }
    if (f === "fita" && Number(lerPref("caderno-fita-avisos") ?? "0") < 2) { recado(t.fita.dica); gravarPref("caderno-fita-avisos", String(Number(lerPref("caderno-fita-avisos") ?? "0") + 1)); }
    setFerramenta(f);
    ligarToque(false); // voltou a escrever: a folha recebe o toque de novo
  };
  const [ajustando, setAjustando] = useState<FerramentaUI | null>(null);
  // As ferramentas ficam na margem da folha. A pessoa escolhe o lado; no celular, sempre no pé.
  const { lado, escolhido: ladoEscolhido, mudar: mudarLado, estreita } = useLadoMargem();
  // Um balão por vez, ao lado do que foi tocado.
  const { aberto: balao, abrir: abrirBalao, abrirEm: abrirBalaoEm, trocar: trocarBalao, fechar: fecharBalao } = useBalao<QualBalao>();
  // Dica da primeira vez, lembrada depois do "Entendi" (ou de abrir o primeiro balão).
  const [dicaMargem, setDicaMargem] = useState(() => lerPref("caderno-dica-margem") !== "1");
  const fecharDica = () => { setDicaMargem(false); gravarPref("caderno-dica-margem", "1"); };
  // Modelo do pincel (redondo, giz, spray...).
  const [modeloPincel, setModeloPincel] = useState<ModeloPincel>(() => {
    const v = lerPref("caderno-pincel-modelo");
    return v && (MODELOS_PINCEL as string[]).includes(v) ? (v as ModeloPincel) : "redondo";
  });
  const mudarModeloPincel = (m: ModeloPincel) => { setModeloPincel(m); gravarPref("caderno-pincel-modelo", m); };
  const [regua, setRegua] = useState<Regua | null>(null);
  const alternarRegua = () => setRegua((r) => {
    if (r) return null;
    const pg = paginas.find((p) => p.id === selId);
    const m = medidaDe(pg?.tamanho ?? "a4");
    return { x1: m.largura * 0.12, y1: m.altura * 0.22, x2: m.largura * 0.88, y2: m.altura * 0.22, op: 0.5 };
  });
  const mudarAjuste = (f: Ferramenta, patch: Partial<AjusteTraco>) => {
    if (patch.tamanho != null && Math.abs(patch.tamanho - ajustes[f].tamanho) > 0.01) trocarEspessuraSalva(f, ajustes[f].tamanho, patch.tamanho);
    gravarAjuste(f, patch);
  };
  const gravarAjuste = (f: Ferramenta, patch: Partial<AjusteTraco>) =>
    setAjustes((a) => {
      const novo = { ...a, [f]: { ...a[f], ...patch } };
      try { localStorage.setItem("caderno-ajustes-traco", JSON.stringify(novo)); } catch { /* ignora */ }
      return novo;
    });
  const [cenas, setCenas] = useState<Record<string, Cena>>({});
  const cenasRef = useRef(cenas);
  cenasRef.current = cenas;
  const [imagemUrls, setImagemUrls] = useState<Record<string, string>>({});
  // Função estável: só muda quando chega imagem nova (deixa o desenho memorizado).
  const imagemUrl = useCallback((id: string) => imagemUrls[id], [imagemUrls]);
  const carregandoImg = useRef<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const [ia, setIa] = useState<EstadoIa | null>(null);
  const [iaAberta, setIaAberta] = useState(false);
  const [adesivosAberto, setAdesivosAberto] = useState(false);
  useEffect(() => { api.estadoIa().then(setIa, () => {}); }, []);
  const [historia, setHistoria] = useState<Record<string, Historia>>({});
  const passoSeq = useRef(0);
  // Quadro infinito: o pedaço que está na tela, e o que estava da última vez.
  const vistaInicial = useRef<Area | null>(null);
  const [vista, setVista] = useState<Area | null>(null);
  const carregadas = useRef<Set<string>>(new Set());
  /** Páginas cujo desenho já chegou do cofre. Antes disso nada é gravado por cima delas. */
  const lidas = useRef<Set<string>>(new Set());
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const carregar = useCallback(async () => {
    try {
      const primeira = !selIdRef.current;
      const [pgs, onde] = await Promise.all([api.listarPaginasCaderno(caderno.id), primeira ? lerOnde() : Promise.resolve({} as Record<string, OndeParou>)]);
      // Abre onde a pessoa parou; caderno novo abre na folha de escrever, não na capa.
      const parou = pgs.find((p) => p.id === achadoDe(caderno.id)?.paginaId) ?? pgs.find((p) => p.id === onde[caderno.id]?.pagina) ?? pgs.find((p) => !capaDaPagina(p)) ?? pgs[0];
      if (primeira && parou && parou !== pgs[0]) rolarPara.current = parou.id;
      if (primeira) vistaInicial.current = onde[caderno.id]?.vista ?? null;
      setPaginas(pgs);
      setSelId((s) => (pgs.some((p) => p.id === s) ? s : parou?.id ?? ""));
    } catch (e) {
      setErro(mensagem(e));
    }
  }, [caderno.id]);
  useEffect(() => void carregar(), [carregar]);
  // Cadernos de antes da capa na página: na primeira vez que abrem, a capa antiga
  // (modelo, nome e desenho) vira a página 1, editável como as outras. Só uma vez:
  // se a pessoa apagar essa página depois, ela não volta.
  const migrando = useRef(false);
  useEffect(() => {
    if (migrando.current || caderno.modo !== "caderno" || capaJaDecidida(caderno.capaCena) || !paginas.length) return;
    if (paginas.some((p) => capaDaPagina(p))) return;
    migrando.current = true;
    void (async () => {
      try {
        const med = TAMANHOS.a4;
        const cena = cenaDaCapaAntiga(lerCenaCapa(caderno.capaCena), caderno.nome, med.largura, med.altura);
        const primeira = paginas[0].ordem;
        const pg = await criarPaginaCapa(caderno, caderno.capa, caderno.nome, primeira > 0 ? primeira / 2 : primeira - 1, cena);
        await api.salvarCaderno({ ...caderno, capaCena: CAPA_NA_PAGINA });
        rolarPara.current = pg.id;
        await carregar();
        avisarMudanca();
      } catch (e) {
        setErro(mensagem(e));
      }
    })();
  }, [paginas, caderno, carregar]);

  // Guarda onde a pessoa está, para abrir ali da próxima vez.
  const nAqui = paginas.findIndex((p) => p.id === selId) + 1;
  useGuardarOnde(caderno.id, nAqui ? { pagina: selId, n: nAqui, total: paginas.length, ...(vista ? { vista } : {}) } : null, [selId, paginas, vista]);

  // Carrega a cena (os traços) de cada página uma vez.
  useEffect(() => {
    for (const p of paginas) {
      if (carregadas.current.has(p.id)) continue;
      carregadas.current.add(p.id);
      api.carregarCenaCaderno(p.id).then((txt) => {
        chegaram.current.set(p.id, txt);
        // A página aberta entra na hora; as outras, em grupo: redesenhar a tela a cada página travava os cadernos grandes.
        if (p.id === selIdRef.current) porQueChegaram();
        else if (!esperaChegar.current) esperaChegar.current = setTimeout(porQueChegaram, 60);
      }, (e) => { carregadas.current.delete(p.id); if (montado.current) setErro(mensagem(e)); });
    }
  }, [paginas]); // eslint-disable-line react-hooks/exhaustive-deps
  const chegaram = useRef(new Map<string, string>());
  const esperaChegar = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const porQueChegaram = () => {
    clearTimeout(esperaChegar.current);
    esperaChegar.current = undefined;
    const lote = [...chegaram.current];
    chegaram.current.clear();
    if (!montado.current) return;
    const novas: Record<string, Cena> = {}, hist: Record<string, Historia> = {};
    for (const [id, txt] of lote) {
      // A lista de páginas pode ter mudado enquanto esta carregava: o que chegou vale do mesmo jeito.
      if (lidas.current.has(id)) continue;
      lidas.current.add(id);
      const lida = lerCena(txt), local = cenasRef.current[id], c = juntarCenas(lida, local);
      novas[id] = c;
      hist[id] = local ? { pilha: [lida, c], vez: [0, ++passoSeq.current], i: 1 } : { pilha: [c], vez: [0], i: 0 };
      if (local) agendarSalvarCena(id, c);
    }
    if (!Object.keys(novas).length) return;
    cenasRef.current = { ...cenasRef.current, ...novas };
    setCenas((m) => ({ ...m, ...novas }));
    setHistoria((h) => ({ ...h, ...hist }));
  };

  const infinito = caderno.modo === "infinito";
  // Documento de texto: abre na ferramenta Texto e com a página na largura toda (letra maior).
  const documento = caderno.modo === "documento";
  const sel = paginas.find((p) => p.id === selId) ?? paginas[0];

  // As cenas que esperam um instante para gravar. Saindo do caderno (ou do Órbita), grava na hora:
  // quem reabre logo em seguida tem que achar o último traço.
  const porGravar = useRef(new Map<string, Cena>());
  const saiu = useRef(false);
  const gravarCena = (id: string) => {
    clearTimeout(timers.current[id]);
    const c = porGravar.current.get(id);
    porGravar.current.delete(id);
    return c && api.salvarCenaCaderno(id, serializarCena(c)).catch((e) => setErro(mensagem(e)));
  };
  const agendarSalvarCena = (id: string, nova: Cena) => {
    clearTimeout(timers.current[id]);
    if (!lidas.current.has(id)) return; // ainda carregando: junta com o que está no cofre quando chegar
    porGravar.current.set(id, nova);
    if (saiu.current) void gravarCena(id);
    else timers.current[id] = setTimeout(() => void gravarCena(id), 700);
  };
  useGuardarAoSair(() => Promise.all([...porGravar.current.keys()].map(gravarCena)));
  useEffect(() => { saiu.current = false; return () => { saiu.current = true; }; }, []);
  /** A cena com o texto da página de texto preservado (o desenho não mexe nele). */
  const comDocumento = (id: string, nova: Cena): Cena => {
    const doc = cenasRef.current[id]?.documento;
    return doc === undefined ? { elementos: nova.elementos } : { elementos: nova.elementos, documento: doc };
  };
  const mudarCena = (id: string, novaSo: Cena) => {
    // Durante uma aula gravada, o que nasce guarda a hora.
    const nova = comDocumento(id, { ...novaSo, elementos: carimbar(novaSo.elementos, cenasRef.current[id]?.elementos, horaDaAula()) });
    setCenas((m) => ({ ...m, [id]: nova }));
    setHistoria((h) => ({ ...h, [id]: comPasso(h[id], nova, ++passoSeq.current) }));
    agendarSalvarCena(id, nova);
  };
  const aoDesenhar = (id: string, traco: Traco) => {
    const atuais = cenas[id]?.elementos ?? [];
    // Rabiscar para apagar: um zigue-zague de caneta ou lápis por cima da escrita apaga o que está
    // embaixo. O rabisco não entra na página; desfazer traz a escrita de volta.
    if (opcoes.rabiscarApaga && (traco.ferramenta === "caneta" || traco.ferramenta === "lapis")) {
      const pts = traco.pontos.map((p) => [p.x, p.y] as Ponto2);
      if (ehRabisco(pts)) {
        const fitas = atuais.filter(ehFita), r = apagarComRabisco(atuais.filter((e) => !ehFita(e)), pts, () => crypto.randomUUID());
        if (r.apagou) {
          mudarCena(id, { elementos: ajustarConectores([...r.elementos, ...fitas], MEDIDA) });
          // Nas primeiras vezes, conta o que aconteceu e como voltar atrás.
          const vezes = Number(lerPref("caderno-rabisco-avisos") ?? "0");
          if (vezes < 3) { recado(t.contexto.rabiscoApagou); gravarPref("caderno-rabisco-avisos", String(vezes + 1)); }
          return;
        }
      }
    }
    mudarCena(id, { elementos: [...atuais, traco] });
  };
  // Forma nova (a seta pode nascer presa a objetos: acerta as pontas na borda deles).
  const aoNovaForma = (id: string, forma: Forma) => mudarCena(id, { elementos: ajustarConectores([...(cenas[id]?.elementos ?? []), forma], MEDIDA) });
  // Borracha com dois modos. "Por pedaço": apaga o pedaço do traço por onde
  // passa (parte os traços em fragmentos), apaga formas por inteiro ao encostar
  // e tira a figura/imagem que a borracha cruzar. "Objeto inteiro": apaga
  // qualquer objeto que encostar (traço, forma, imagem ou texto). Ao vivo não
  // mexe no histórico; registra um passo quando a pessoa solta.
  const protegidos = useRef<Forma[]>([]);
  const apagarParcial = (pid: string, x: number, y: number, raio: number) =>
    setCenas((m) => {
      const c = m[pid] ?? cenaVazia();
      const novos: Elemento[] = [];
      let mudou = false;
      // Fita na ponta da borracha: sai só ela. O que estava coberto fica até a borracha soltar e voltar.
      const dentroDe = (f: { x1: number; y1: number; x2: number; y2: number }) => x >= Math.min(f.x1, f.x2) - raio && x <= Math.max(f.x1, f.x2) + raio && y >= Math.min(f.y1, f.y2) - raio && y <= Math.max(f.y1, f.y2) + raio;
      const fita = opcoes.borrachaSoMarca ? undefined : c.elementos.find((e) => ehFita(e) && !fitaLevantada(e.id) && dentroDe(e));
      if (fita && ehFita(fita)) {
        protegidos.current.push(fita);
        const nova: Cena = { ...c, elementos: c.elementos.filter((e) => e.id !== fita.id) };
        agendarSalvarCena(pid, nova);
        return { ...m, [pid]: nova };
      }
      if (protegidos.current.some(dentroDe)) return m;
      for (const el of c.elementos) {
        // "Só o marca-texto": o resto fica como está.
        if (opcoes.borrachaSoMarca && !(el.tipo === "traco" && el.ferramenta === "marcatexto")) { novos.push(el); continue; }
        if (modoBorracha === "objeto") {
          if (elementoNoPonto(el, x, y, raio, MEDIDA)) mudou = true; else novos.push(el);
          continue;
        }
        if (el.tipo === "traco") {
          const frags = fragmentosAoApagar(el, x, y, raio);
          if (frags === null) { novos.push(el); continue; }
          mudou = true;
          frags.forEach((pontos, i) => novos.push({ ...el, id: i === 0 ? el.id : crypto.randomUUID(), pontos }));
        } else if (el.tipo === "forma") {
          if (el.preenche || el.fita ? elementoNoPonto(el, x, y, raio, MEDIDA) : formaAtingida(el, x, y, raio)) mudou = true; else novos.push(el);
        } else if (el.tipo === "imagem") {
          if (imagemAtingida(el, x, y, raio * 0.5)) mudou = true; else novos.push(el);
        } else novos.push(el); // o texto só sai no modo "objeto inteiro"
      }
      if (!mudou) return m;
      const nova: Cena = { ...c, elementos: ajustarConectores(novos, MEDIDA) };
      agendarSalvarCena(pid, nova);
      return { ...m, [pid]: nova };
    });
  const apagarParcialFim = (pid: string) => {
    protegidos.current = [];
    registrarCena(pid, cenasRef.current[pid] ?? cenaVazia());
    if (opcoes.borrachaVolta && antesDaBorracha.current !== "borracha") setFerramenta(antesDaBorracha.current);
  };

  // Caixas de texto. Criar e apagar são um passo de desfazer; digitar e mover
  // atualizam a cena ao vivo (sem encher o histórico) e registram um passo ao
  // terminar. Caixa deixada vazia some sozinha.
  const registrarCena = (pid: string, nova: Cena) =>
    setHistoria((h) => {
      const topo = h[pid]?.pilha[h[pid].i];
      if (topo && serializarCena(topo) === serializarCena(nova)) return h;
      return { ...h, [pid]: comPasso(h[pid], nova, ++passoSeq.current) };
    });
  const aoNovoTexto = (pid: string, x: number, y: number, nota = false, larguraArrastada?: number) => {
    // Com uma caixa aberta, tocar fora só confirma o texto (não abre outra).
    if (editandoTexto) { setEditandoTexto(""); return; }
    const largura = larguraArrastada ?? (nota ? 240 : LARGURA_TEXTO_PADRAO);
    const novo: Texto = nota
      ? { tipo: "texto", id: crypto.randomUUID(), x, y, largura, texto: "", cor: "#1f2937", tamanho: tamTexto, fundo: FUNDOS_NOTA[0] }
      : { tipo: "texto", id: crypto.randomUUID(), x, y, largura, texto: "", cor, tamanho: tamTexto };
    mudarCena(pid, { elementos: [...(cenas[pid]?.elementos ?? []), novo] });
    setEditandoTexto(novo.id);
  };
  const atualizarTexto = (pid: string, id: string, patch: Partial<Texto>) =>
    setCenas((m) => {
      const c = m[pid] ?? cenaVazia();
      const nova: Cena = { ...c, elementos: c.elementos.map((e) => (e.id === id && e.tipo === "texto" ? { ...e, ...patch } : e)) };
      agendarSalvarCena(pid, nova);
      return { ...m, [pid]: nova };
    });
  const aoFimTexto = (pid: string, id: string) => {
    setEditandoTexto((a) => (a === id ? "" : a));
    const c = cenasRef.current[pid];
    if (!c) return;
    const el = c.elementos.find((e) => e.id === id);
    const nasceu = caixaNova.current?.texto === id ? caixaNova.current : null;
    if (nasceu) caixaNova.current = null;
    if (el && el.tipo === "texto" && textoVazio(el.texto)) {
      // Caixa só de texto que ficou em branco some com a seta que veio com ela.
      const g = el.grupo, sozinha = !!g && c.elementos.filter((e) => e.grupo === g).length === 2;
      const nova: Cena = { ...c, elementos: c.elementos.filter((e) => e.id !== id && !(nasceu && nasceu.solta && e.id === nasceu.seta)).map((e) => { if (!sozinha || e.grupo !== g) return e; const { grupo: _g, ...resto } = e; return resto; }) };
      setCenas((m) => ({ ...m, [pid]: nova }));
      setHistoria((h) => ({ ...h, [pid]: comTextoPronto(h[pid], nova, id, ++passoSeq.current) }));
      agendarSalvarCena(pid, nova);
    } else {
      let els = c.elementos;
      if (nasceu?.solta) els = assentarTexto(els, id, nasceu.lado, nasceu.lugar, MEDIDA);
      els = ajustarConectores(centrarNaForma(els, id, MEDIDA), MEDIDA);
      const nova: Cena = els === c.elementos ? c : comDocumento(pid, { elementos: els });
      if (nova !== c) { setCenas((m) => ({ ...m, [pid]: nova })); agendarSalvarCena(pid, nova); }
      setHistoria((h) => ({ ...h, [pid]: comTextoPronto(h[pid], nova, id, ++passoSeq.current) }));
    }
  };
  // Caixas ligadas (quadro infinito) e escrever dentro de uma forma. Ao acabar, volta para a
  // seleção com a caixa selecionada, para seguir para a próxima.
  const caixaNova = useRef<{ texto: string; seta: string; solta: boolean; lado: LadoCaixa; lugar: Cantos } | null>(null);
  const voltarSelecao = useRef<{ texto: string; pid: string; ids: string[]; ferramenta: FerramentaUI } | null>(null);
  const abrirTextoDaCaixa = (pid: string, texto: string, ids: string[]) => {
    voltarSelecao.current = { texto, pid, ids, ferramenta: ehSelecao ? ferramenta : "selecao" };
    setFerramenta("texto");
    setEditandoTexto(texto);
  };
  const escreverNaCaixa = (pid: string, id: string) => {
    const els = cenasRef.current[pid]?.elementos ?? [];
    const e = els.find((x) => x.id === id);
    if (e?.tipo === "texto") { abrirTextoDaCaixa(pid, id, expandirGrupos(els, [id])); return; }
    const r = escreverNaForma(els, id, tamTexto, MEDIDA, () => crypto.randomUUID());
    if (!r) return;
    if (r.elementos !== els) mudarCena(pid, { elementos: r.elementos });
    abrirTextoDaCaixa(pid, r.texto, r.ids);
  };
  const caixaAoLado = (pid: string, ids: string[], lado: LadoCaixa, ponto?: { x: number; y: number }) => {
    const r = novaCaixa(cenasRef.current[pid]?.elementos ?? [], ids, lado, MEDIDA, tamTexto, () => crypto.randomUUID(), ponto);
    if (!r) return;
    mudarCena(pid, { elementos: ajustarConectores(r.elementos, MEDIDA) });
    caixaNova.current = { texto: r.texto, seta: r.seta, solta: r.ids.length === 1, lado, lugar: r.lugar };
    abrirTextoDaCaixa(pid, r.texto, r.ids);
  };
  /** A primeira caixa: no meio do que está à vista, pronta para escrever. */
  const caixaNoMeio = () => {
    if (!sel) return;
    const m = meioDaVista(), id = crypto.randomUUID();
    const f: Forma = { tipo: "forma", id, forma: "retangulo", x1: Math.round(m.x - 120), y1: Math.round(m.y - 44), x2: Math.round(m.x + 120), y2: Math.round(m.y + 44), cor, espessura: 3 };
    const r = escreverNaForma([...(cenasRef.current[sel.id]?.elementos ?? []), f], id, tamTexto, MEDIDA, () => crypto.randomUUID());
    if (!r) return;
    mudarCena(sel.id, { elementos: r.elementos });
    abrirTextoDaCaixa(sel.id, r.texto, r.ids);
  };
  const ligarSelecao = (pid: string, ids: string[], alvo: string) => {
    const els = cenasRef.current[pid]?.elementos ?? [], c = caixaDe(els, ids);
    const novos = c ? ligarCaixas(els, c.base.id, alvo, () => crypto.randomUUID()) : els;
    if (novos !== els) mudarCena(pid, { elementos: ajustarConectores(novos, MEDIDA) });
  };
  // Página de texto: o editor tem o próprio desfazer; aqui só guarda (sem encher o histórico do desenho).
  const atualizarDocumento = (pid: string, html: string) =>
    setCenas((m) => {
      const c = m[pid] ?? cenaVazia();
      if ((c.documento ?? "") === html) return m;
      const nova: Cena = { ...c, documento: html };
      agendarSalvarCena(pid, nova);
      return { ...m, [pid]: nova };
    });
  const aoMoverFimTexto = (pid: string) => registrarCena(pid, cenasRef.current[pid] ?? cenaVazia());
  const apagarElemento = (pid: string, id: string) => mudarCena(pid, { elementos: (cenas[pid]?.elementos ?? []).filter((e) => e.id !== id) });
  // Recolore a caixa de texto em edição (tocar numa cor com a caixa aberta).
  const recolorTextoEditando = (c: string) => {
    if (!editandoTexto) return;
    for (const [pid, cena] of Object.entries(cenasRef.current)) {
      if (cena.elementos.some((e) => e.id === editandoTexto && e.tipo === "texto")) {
        mudarCena(pid, { elementos: cena.elementos.map((e) => (e.id === editandoTexto ? { ...e, cor: c } : e)) });
        return;
      }
    }
  };
  // Ao sair das ferramentas de texto/nota, fecha a edição (caixa vazia some).
  useEffect(() => { if (!ehTexto) setEditandoTexto(""); }, [ehTexto]);
  // Quando a caixa em edição muda, finaliza a anterior (vazia some; senão vira
  // um passo de desfazer). Assim o menu da IA não encerra a edição ao abrir.
  const anteriorEdit = useRef("");
  useEffect(() => {
    const ant = anteriorEdit.current;
    anteriorEdit.current = editandoTexto;
    if (!ant || ant === editandoTexto) return;
    for (const [pid, c] of Object.entries(cenasRef.current)) {
      if (c.elementos.some((e) => e.id === ant)) { aoFimTexto(pid, ant); break; }
    }
    // Veio de uma caixa selecionada: volta para ela (se a pessoa não trocou de ferramenta).
    const v = voltarSelecao.current;
    voltarSelecao.current = null;
    if (v?.texto === ant && !editandoTexto && ferramenta === "texto") { setFerramenta(v.ferramenta); setSelPid(v.pid); setSelIds(v.ids); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editandoTexto]);
  // Ao sair da seleção (laço ou cursor), limpa a seleção.
  useEffect(() => { if (!ehSelecao) { limparSelecao(); setAcrescentar(false); } }, [ehSelecao]);

  // Seleção (laço ou cursor): seleciona, move, escala, recolore e apaga em bloco.
  const selecionarLaco = (pid: string, ids: string[]) => { setSelPid(pid); setSelIds(ids); };
  // Ao mover/girar/escalar, as setas presas aos objetos acompanham; seta
  // movida sozinha se solta do objeto.
  const transformarSelecao = (pid: string, ids: string[], fn: (el: Elemento) => Elemento) =>
    setCenas((m) => {
      const c = m[pid] ?? cenaVazia();
      const movidos = c.elementos.map((e) => (ids.includes(e.id) ? fn(e) : e));
      const nova: Cena = { ...c, elementos: ajustarConectores(soltarSetasMovidas(movidos, ids), MEDIDA) };
      agendarSalvarCena(pid, nova);
      return { ...m, [pid]: nova };
    });
  const moverSelecao = (pid: string, ids: string[], dx: number, dy: number) => transformarSelecao(pid, ids, (el) => transladar(el, dx, dy));
  const escalarSelecao = (pid: string, ids: string[], ax: number, ay: number, fator: number) => transformarSelecao(pid, ids, (el) => escalar(el, ax, ay, fator));
  const rotacionarSelecao = (pid: string, ids: string[], ax: number, ay: number, graus: number) => transformarSelecao(pid, ids, (el) => rotacionar(el, ax, ay, graus));
  // Camadas: para a frente/trás de tudo, ou um nível (passa pelo objeto que
  // encosta). Preserva a ordem entre os selecionados.
  const ordenarSelecao = (pid: string, ids: string[], frente: boolean) =>
    mudarCena(pid, { elementos: ordenarTudo(cenas[pid]?.elementos ?? [], ids, frente) });
  const nivelSelecao = (pid: string, ids: string[], frente: boolean) => {
    const els = cenas[pid]?.elementos ?? [];
    const novos = moverUmNivel(els, ids, frente, MEDIDA);
    if (novos !== els) mudarCena(pid, { elementos: novos });
  };
  // Grupos: objetos agrupados se selecionam e se movem juntos.
  const agruparSelecao = () => {
    if (!selPid || selIds.length < 2) return;
    mudarCena(selPid, { elementos: agrupar(cenas[selPid]?.elementos ?? [], selIds, crypto.randomUUID()) });
  };
  const desagruparSelecao = () => {
    if (!selPid || !selIds.length) return;
    mudarCena(selPid, { elementos: desagrupar(cenas[selPid]?.elementos ?? [], selIds) });
  };
  const fimGestoSelecao = (pid: string) => registrarCena(pid, cenasRef.current[pid] ?? cenaVazia());
  const recolorirSelecao = (c: string) => {
    if (!selPid || !selIds.length) return;
    mudarCena(selPid, { elementos: (cenas[selPid]?.elementos ?? []).map((e) => (selIds.includes(e.id) ? { ...e, cor: c } : e)) });
  };
  const apagarSelecao = () => {
    if (!selPid || !selIds.length) return;
    mudarCena(selPid, { elementos: ajustarConectores((cenas[selPid]?.elementos ?? []).filter((e) => !selIds.includes(e.id)), MEDIDA) });
    limparSelecao();
  };

  // Teclado com a seleção ativa: Delete apaga, setas movem (Shift = passo
  // maior), Esc solta, Ctrl+A seleciona a página toda, Ctrl+G agrupa,
  // Ctrl+Shift+G desagrupa, Ctrl+] / Ctrl+[ um nível para a frente/trás
  // (com Shift: para a frente/trás de tudo).
  const fimTeclaTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const aoTeclaRef = useRef<(e: KeyboardEvent) => void>(() => {});
  aoTeclaRef.current = (e: KeyboardEvent) => {
    if (!ehSelecao) return;
    const alvo = e.target as HTMLElement | null;
    if (alvo?.closest?.("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const tecla = e.key.toLowerCase();
    if (ctrl && !e.shiftKey && tecla === "a") {
      const pid = selId || paginas[0]?.id;
      if (!pid) return;
      e.preventDefault();
      setSelPid(pid);
      setSelIds((cenas[pid]?.elementos ?? []).map((el) => el.id));
      return;
    }
    if (!selPid || !selIds.length) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); apagarSelecao(); return; }
    if (e.key === "Escape") { limparSelecao(); return; }
    if (ctrl && tecla === "g") { e.preventDefault(); if (e.shiftKey) desagruparSelecao(); else agruparSelecao(); return; }
    if (ctrl && ["]", "[", "}", "{"].includes(e.key)) {
      e.preventDefault();
      const frente = e.key === "]" || e.key === "}";
      if (e.shiftKey) ordenarSelecao(selPid, selIds, frente); else nivelSelecao(selPid, selIds, frente);
      return;
    }
    // Quadro infinito: Ctrl e uma seta criam a próxima caixa para aquele lado (Alt + ← já é "voltar" no app).
    const ladoTecla = ({ ArrowUp: "cima", ArrowRight: "direita", ArrowDown: "baixo", ArrowLeft: "esquerda" } as Record<string, LadoCaixa | undefined>)[e.key];
    if (infinito && ctrl && !e.altKey && !e.shiftKey && !e.repeat && ladoTecla && caixaDe(cenas[selPid]?.elementos ?? [], selIds)) { e.preventDefault(); caixaAoLado(selPid, selIds, ladoTecla); return; }
    if (e.key === "Enter" && !ctrl && caixaSel) { e.preventDefault(); escreverNaCaixa(selPid, caixaSel.texto?.id ?? caixaSel.base.id); return; }
    const setas: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (setas[e.key] && !ctrl && !e.altKey) {
      e.preventDefault();
      const passo = e.shiftKey ? 10 : 1;
      const pid = selPid;
      moverSelecao(pid, selIds, setas[e.key][0] * passo, setas[e.key][1] * passo);
      // Um passo de desfazer por "rajada" de setas, não por tecla.
      clearTimeout(fimTeclaTimer.current);
      fimTeclaTimer.current = setTimeout(() => fimGestoSelecao(pid), 450);
    }
  };
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => aoTeclaRef.current(e);
    window.addEventListener("keydown", ouvir);
    return () => window.removeEventListener("keydown", ouvir);
  }, []);

  // Zoom das páginas: pinça com dois dedos ou Ctrl + roda do mouse, sempre
  // centrado no ponto do gesto, sem animação. O ponto sob os dedos fica parado.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const infinitoRef = useRef(infinito);
  infinitoRef.current = infinito;
  const ancoraZoom = useRef<{ cx: number; cy: number; px: number; py: number; fator: number } | null>(null);
  const aplicarZoom = (novo: number, px: number, py: number) => {
    const el = area.current;
    const z0 = zoomRef.current, z1 = infinitoRef.current ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN_INFINITO, novo)) : limitarZoom(novo);
    if (!el || Math.abs(z1 - z0) < 0.001) return;
    ancoraZoom.current = { cx: el.scrollLeft + px, cy: el.scrollTop + py, px, py, fator: z1 / z0 };
    zoomRef.current = z1;
    flushSync(() => setZoom(z1));
  };
  const aplicarZoomRef = useRef(aplicarZoom);
  aplicarZoomRef.current = aplicarZoom;
  useLayoutEffect(() => {
    const a = ancoraZoom.current, el = area.current;
    if (!a || !el) return;
    ancoraZoom.current = null;
    el.scrollLeft = a.cx * a.fator - a.px;
    el.scrollTop = a.cy * a.fator - a.py;
  }, [zoom]);
  const voltarZoom = () => {
    const el = area.current;
    if (el) aplicarZoom(1, el.clientWidth / 2, el.clientHeight / 2); else setZoom(1);
  };
  // ---------- Toque: rolar, virar a página, pinça e gestos ----------
  // O caderno cuida sozinho do dedo (o navegador não rola a folha): assim a caneta
  // nunca é interrompida porque o Safari resolveu rolar no meio do traço, e os
  // gestos (dois toques com dois dedos etc.) funcionam igual em qualquer aparelho.
  const soCanetaRef = useRef(soCanetaEfetivo);
  soCanetaRef.current = soCanetaEfetivo;
  const travadaRef = useRef(travada);
  travadaRef.current = travada;
  const lateralRef = useRef(lateral);
  lateralRef.current = lateral;
  const paginandoRef = useRef(false);
  const gestosRef = useRef(gestosLigados);
  gestosRef.current = gestosLigados;
  const gestoRef = useRef<(a: AcaoGesto, x: number, y: number) => void>(() => {});
  // A caneta está encostada agora? Quando levantou pela última vez?
  const caneta = useRef({ encostada: new Set<number>(), levantou: -1e9 });
  const anim = useRef(0);
  const pararAnim = () => { cancelAnimationFrame(anim.current); anim.current = 0; };
  /** Onde cada página começa, no eixo da rolagem (px). */
  const iniciosPaginas = () => {
    const el = area.current;
    if (!el) return [] as number[];
    return [...el.querySelectorAll<HTMLElement>(".caderno-folha-bloco")].map((b) => (lateralRef.current ? b.offsetLeft : b.offsetTop));
  };
  const posicaoRolagem = () => { const el = area.current; return el ? (lateralRef.current ? el.scrollLeft : el.scrollTop) : 0; };
  /** Rola até a posição: suave e curto (200 ms); no baixo estímulo, na hora. */
  const rolarAte = (pos: number, suave: boolean) => {
    const el = area.current;
    if (!el) return;
    pararAnim();
    const lat = lateralRef.current;
    const ini = lat ? el.scrollLeft : el.scrollTop;
    const por = (v: number) => { if (lat) el.scrollLeft = v; else el.scrollTop = v; };
    if (!suave || semMovimento() || Math.abs(pos - ini) < 2) { por(pos); return; }
    const t0 = performance.now();
    const passo = (agora: number) => {
      const k = Math.min(1, (agora - t0) / 200);
      por(ini + (pos - ini) * (1 - (1 - k) ** 3));
      anim.current = k < 1 ? requestAnimationFrame(passo) : 0;
    };
    anim.current = requestAnimationFrame(passo);
  };
  /** Continua rolando um pouco depois de soltar o dedo (como no resto do sistema). */
  const inercia = (vx: number, vy: number) => {
    const el = area.current;
    if (!el || semMovimento()) return;
    pararAnim();
    let ux = vx, uy = vy, antes = performance.now();
    const passo = (agora: number) => {
      const dt = Math.min(40, agora - antes);
      antes = agora;
      el.scrollLeft += ux * dt;
      el.scrollTop += uy * dt;
      const f = Math.pow(0.94, dt / 16);
      ux *= f; uy *= f;
      anim.current = Math.hypot(ux, uy) > 0.03 ? requestAnimationFrame(passo) : 0;
    };
    anim.current = requestAnimationFrame(passo);
  };
  /** Modo "página inteira": ao soltar, encaixa numa página (vira a folha). */
  const alinharPagina = (velocidade: number, origem: number) => {
    const el = area.current;
    const ini = iniciosPaginas();
    if (!el || !ini.length) return;
    const tam = lateralRef.current ? el.clientWidth : el.clientHeight;
    rolarAte(ini[paginaAoSoltar(posicaoRolagem(), ini, velocidade, tam, origem)], true);
  };
  const alinharAoMaisPerto = () => {
    const ini = iniciosPaginas();
    if (!ini.length) return;
    const pos = posicaoRolagem();
    const i = ini.reduce((m, v, k) => (Math.abs(v - pos) < Math.abs(ini[m] - pos) ? k : m), 0);
    if (Math.abs(ini[i] - pos) > 1) rolarAte(ini[i], true);
  };
  const alinharRef = useRef({ alinharPagina, alinharAoMaisPerto, inercia, pararAnim });
  alinharRef.current = { alinharPagina, alinharAoMaisPerto, inercia, pararAnim };

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const det = criarDetectorDeToques();
    // Toques que nunca rolam nem dão zoom: a mão apoiada (área de contato grande)
    // e, com "só caneta", qualquer toque enquanto a caneta encosta e logo depois.
    const ignorados = new Set<number>();
    const canetaRecente = () => caneta.current.encostada.size > 0 || performance.now() - caneta.current.levantou < CANETA_PAUSA_MS;
    const temCaneta = (ev: TouchEvent) => [...ev.touches].some(ehCanetaToque);
    const ehPalma = (tq: Touch) => {
      const d = tamanhoDoToque(tq);
      if (d > PALMA_PX) return true;
      const escrevendo = caneta.current.encostada.size > 0 || performance.now() - caneta.current.levantou < ESCREVENDO_MS;
      return soCanetaRef.current && escrevendo && d > PALMA_ESCREVENDO_PX;
    };
    // Dedos de verdade (a Apple Pencil, no Safari, também gera "toques": fica de fora).
    const dedos = (ev: TouchEvent) => [...ev.touches].filter((tq) => !ehCanetaToque(tq) && !ignorados.has(tq.identifier));
    let pinca: { d0: number; z0: number; mx: number; my: number } | null = null;
    let arrasto: { x: number; y: number; origem: number; amostras: { t: number; x: number; y: number }[] } | null = null;
    const meio = (a: Touch, b: Touch) => {
      const r = el.getBoundingClientRect();
      return { mx: (a.clientX + b.clientX) / 2 - r.left, my: (a.clientY + b.clientY) / 2 - r.top, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 };
    };
    /** Marca os toques a ignorar; diz se agora nada pode rolar (folha travada). */
    const filtrar = (ev: TouchEvent, novos: Iterable<Touch>) => {
      const recente = soCanetaRef.current && (canetaRecente() || temCaneta(ev));
      for (const tq of novos) {
        if (ehCanetaToque(tq) || ignorados.has(tq.identifier)) continue;
        if (ehPalma(tq) || recente) ignorados.add(tq.identifier);
      }
      return travadaRef.current;
    };
    const comecarArrasto = (tq: Touch) => {
      const agora = performance.now();
      arrasto = { x: tq.clientX, y: tq.clientY, origem: paginaNaPosicao(posicaoRolagem() + 1, iniciosPaginas()), amostras: [{ t: agora, x: tq.clientX, y: tq.clientY }] };
    };
    const inicio = (ev: TouchEvent) => {
      alinharRef.current.pararAnim();
      const agora = performance.now();
      for (const tq of ev.changedTouches) {
        if (ehCanetaToque(tq)) det.cancelar();
        else if (!ehPalma(tq)) det.descer(tq.identifier, tq.clientX, tq.clientY, agora);
      }
      const parado = filtrar(ev, ev.changedTouches);
      const ds = dedos(ev);
      if (ds.length >= 2) multiToque.current = true; // dois dedos nunca desenham
      if (parado) { pinca = null; arrasto = null; return; }
      if (ds.length >= 2) {
        const m = meio(ds[0], ds[1]);
        pinca = { d0: m.d, z0: zoomRef.current, mx: m.mx, my: m.my };
        arrasto = null;
      } else if (ds.length === 1) {
        const alvo = ev.target as Element | null;
        if (alvo?.closest?.("input, textarea, select, button, a, [contenteditable='true'], .caderno-caixa.editando, .caderno-regua-camada, .caderno-sel-acoes")) return;
        // Com "só caneta", o dedo arrasta a folha; sem ela, o dedo risca na folha
        // e só arrasta fora dela (nas margens).
        const naFolha = !!alvo?.closest?.(".caderno-folha-area");
        if (soCanetaRef.current || !naFolha) comecarArrasto(ds[0]);
      }
    };
    const mover = (ev: TouchEvent) => {
      for (const tq of ev.changedTouches) det.mover(tq.identifier, tq.clientX, tq.clientY);
      // Durante a pinça, os dedos não viram "palma" no meio do gesto (o polegar,
      // apertando, aumenta a área de contato e a pinça parava).
      if (!pinca && filtrar(ev, ev.touches)) { pinca = null; arrasto = null; return; }
      if (pinca && travadaRef.current) { pinca = null; return; }
      const ds = dedos(ev);
      if (pinca && ds.length >= 2) {
        if (ev.cancelable) ev.preventDefault();
        const m = meio(ds[0], ds[1]);
        el.scrollLeft -= m.mx - pinca.mx; // dois dedos também arrastam
        el.scrollTop -= m.my - pinca.my;
        pinca.mx = m.mx; pinca.my = m.my;
        aplicarZoomRef.current(pinca.z0 * (m.d / pinca.d0), m.mx, m.my);
      } else if (arrasto && ds.length === 1) {
        if (ev.cancelable) ev.preventDefault();
        const tq = ds[0];
        el.scrollLeft -= tq.clientX - arrasto.x;
        el.scrollTop -= tq.clientY - arrasto.y;
        arrasto.x = tq.clientX; arrasto.y = tq.clientY;
        const agora = performance.now();
        arrasto.amostras.push({ t: agora, x: tq.clientX, y: tq.clientY });
        while (arrasto.amostras.length > 2 && agora - arrasto.amostras[0].t > 120) arrasto.amostras.shift();
      }
    };
    const fim = (ev: TouchEvent) => {
      const agora = performance.now();
      for (const tq of ev.changedTouches) {
        ignorados.delete(tq.identifier);
        if (ehCanetaToque(tq)) { caneta.current.levantou = agora; continue; }
        const g = det.subir(tq.identifier, agora);
        if (g && gestosRef.current) {
          const a = acaoDoGesto(g, soCanetaRef.current);
          if (a) gestoRef.current(a, g.x, g.y);
        }
      }
      const ds = dedos(ev);
      if (pinca && ds.length < 2) {
        pinca = null;
        // Soltou perto de 100%: volta exatamente para a página inteira.
        if (Math.abs(zoomRef.current - 1) < 0.12 && zoomRef.current !== 1) aplicarZoomRef.current(1, el.clientWidth / 2, el.clientHeight / 2);
        if (ds.length === 1) comecarArrasto(ds[0]);
        if (ev.touches.length === 0 && paginandoRef.current) setTimeout(() => alinharRef.current.alinharAoMaisPerto(), 0);
      } else if (arrasto && ds.length === 0) {
        const a = arrasto;
        arrasto = null;
        const am = a.amostras.filter((x) => agora - x.t < 120);
        let vx = 0, vy = 0;
        if (am.length >= 2) {
          const p0 = am[0], p1 = am[am.length - 1], dt = Math.max(8, p1.t - p0.t);
          vx = -(p1.x - p0.x) / dt; vy = -(p1.y - p0.y) / dt;
        }
        // Puxou além da última página o bastante: cria a página nova (e vai para ela).
        if (soltarRef.current()) return;
        if (paginandoRef.current) alinharRef.current.alinharPagina(lateralRef.current ? vx : vy, a.origem);
        else alinharRef.current.inercia(vx, vy);
      }
      if (ev.touches.length === 0) { multiToque.current = false; ignorados.clear(); }
    };
    // A caneta por eventos de ponteiro (vale em qualquer navegador).
    const canetaDesce = (ev: PointerEvent) => { if (ev.pointerType === "pen") { caneta.current.encostada.add(ev.pointerId); det.cancelar(); } };
    const canetaSobe = (ev: PointerEvent) => {
      if (ev.pointerType !== "pen" || !caneta.current.encostada.delete(ev.pointerId)) return;
      caneta.current.levantou = performance.now();
    };
    // Ctrl + roda (e a pinça do touchpad, que chega assim): zoom no cursor.
    const roda = (ev: WheelEvent) => {
      alinharRef.current.pararAnim();
      if (!ev.ctrlKey) return;
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      aplicarZoomRef.current(zoomRef.current * Math.exp(-ev.deltaY * 0.0025), ev.clientX - r.left, ev.clientY - r.top);
    };
    // Safari: sem isto, a pinça aumentaria a página inteira do app.
    const gesto = (ev: Event) => ev.preventDefault();
    el.addEventListener("pointerdown", canetaDesce, true);
    // Levantar a caneta é ouvido na janela inteira (ela pode sair da área).
    window.addEventListener("pointerup", canetaSobe, true);
    window.addEventListener("pointercancel", canetaSobe, true);
    el.addEventListener("touchstart", inicio, { passive: false });
    el.addEventListener("touchmove", mover, { passive: false });
    el.addEventListener("touchend", fim);
    el.addEventListener("touchcancel", fim);
    el.addEventListener("wheel", roda, { passive: false });
    el.addEventListener("gesturestart", gesto);
    el.addEventListener("gesturechange", gesto);
    return () => {
      el.removeEventListener("pointerdown", canetaDesce, true);
      window.removeEventListener("pointerup", canetaSobe, true);
      window.removeEventListener("pointercancel", canetaSobe, true);
      el.removeEventListener("touchstart", inicio);
      el.removeEventListener("touchmove", mover);
      el.removeEventListener("touchend", fim);
      el.removeEventListener("touchcancel", fim);
      el.removeEventListener("wheel", roda);
      el.removeEventListener("gesturestart", gesto);
      el.removeEventListener("gesturechange", gesto);
      cancelAnimationFrame(anim.current);
    };
  }, [infinito]);
  // Tamanho útil da área (para a página caber inteira na tela).
  const [alturaArea, setAlturaArea] = useState(0);
  const [larguraArea, setLarguraArea] = useState(0);
  useEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const medir = () => { setAlturaArea(el.clientHeight); setLarguraArea(el.clientWidth); };
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, [infinito]);
  // "Página inteira" (ou rolagem lateral): cada página ocupa a área toda; no zoom
  // 100%, soltar a rolagem vira a página. "Largura toda": rola livre.
  const encaixeEf: Encaixe = apresentando ? "pagina" : encaixe;
  const modoPagina = !infinito && (lateral || (encaixeEf === "pagina" && !documento));
  const paginando = modoPagina && Math.abs(zoom - 1) < 0.02;
  paginandoRef.current = paginando;
  const larguraNaTela = (pg: PaginaCaderno) => (infinito ? medidaDe(pg.tamanho).largura * zoom : larguraArea && alturaArea
    ? larguraDaPagina({ largura: larguraArea, altura: alturaArea }, medidaDe(pg.tamanho), lateral ? "pagina" : encaixeEf, lateral) * zoom
    : 0);
  // Sobra tela dos lados (monitor largo, zoom menor): a folha ganha o fio em volta, senão só embaixo.
  const folhaSolta = !infinito && !!sel && larguraNaTela(sel) < larguraArea - 2;
  const blocoNaTela = modoPagina && larguraArea && alturaArea ? { largura: larguraArea * zoom, altura: alturaArea * zoom } : null;

  // ---------- Quadro infinito ----------
  /** O fim (direita e baixo) e o centro do conteúdo do quadro, em unidades do quadro. */
  const contornoDoQuadro = (pid: string) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const el of cenasRef.current[pid]?.elementos ?? []) {
      const l = limitesDoElemento(el, MEDIDA);
      if (!l) continue;
      x0 = Math.min(x0, l.x); y0 = Math.min(y0, l.y); x1 = Math.max(x1, l.x + l.largura); y1 = Math.max(y1, l.y + l.altura);
    }
    return x0 === Infinity ? null : { caixa: { x0, y0, x1, y1 }, fim: { x: x1, y: y1 }, centro: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } };
  };
  // Cresce para a direita e para baixo quando o desenho chega perto da borda (sem mexer no
  // que já está lá). Para a esquerda e para cima, o conteúdo é empurrado para dentro (também
  // no histórico, para o desfazer continuar certo) e a tela acompanha, sem pular.
  const ajusteRolagem = useRef<{ dx: number; dy: number } | null>(null);
  useEffect(() => {
    if (!infinito) return;
    const p = paginas[0];
    if (!p || !cenas[p.id]) return;
    const cont = contornoDoQuadro(p.id);
    const { dx, dy } = deslocamentoPara(cont ? { x: cont.caixa.x0, y: cont.caixa.y0 } : null);
    let medida = medidaDe(p.tamanho);
    if (dx || dy) {
      const mover = (c: Cena): Cena => ({ ...c, elementos: c.elementos.map((e) => transladar(e, dx, dy)) });
      const nova = mover(cenas[p.id]);
      setCenas((m) => ({ ...m, [p.id]: nova }));
      setHistoria((h) => (h[p.id] ? { ...h, [p.id]: { ...h[p.id], pilha: h[p.id].pilha.map(mover) } } : h));
      agendarSalvarCena(p.id, nova);
      setCorrecao((c) => (c?.pid === p.id ? null : c));
      medida = { largura: medida.largura + dx, altura: medida.altura + dy };
      ajusteRolagem.current = { dx: dx * zoom, dy: dy * zoom };
    }
    const fim = cont ? { x: cont.fim.x + dx, y: cont.fim.y + dy } : null;
    const novo = crescerAte(fim, medida) ?? (dx || dy ? medida : null);
    if (!novo) return;
    const lugares = lugaresDe(p.papel);
    const pg = { ...p, tamanho: tamanhoInfinito(novo.largura, novo.altura), ...((dx || dy) && lugares.length ? { papel: { ...(p.papel as object), lugares: lugares.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })) } } : {}) };
    setPaginas((ps) => ps.map((x) => (x.id === p.id ? pg : x)));
    void api.salvarPaginaCaderno(pg).catch((e) => setErro(mensagem(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [infinito, cenas, paginas]);
  // Depois de empurrar o conteúdo, a tela anda o mesmo tanto: o que estava à vista continua no lugar.
  useLayoutEffect(() => {
    const a = ajusteRolagem.current, el = area.current;
    if (!a || !el) return;
    ajusteRolagem.current = null;
    el.scrollLeft += a.dx;
    el.scrollTop += a.dy;
  }, [paginas]);
  // Ir para um pedaço do quadro: acerta o zoom para caber e põe o meio dele no meio da tela.
  const alvoVista = useRef<{ cx: number; cy: number } | null>(null);
  const centrarNoAlvo = () => {
    const a = alvoVista.current, el = area.current;
    const bloco = a && paginas[0] ? el?.querySelector<HTMLElement>(`#pg-${paginas[0].id}`) : null;
    if (!a || !el || !bloco) return;
    alvoVista.current = null;
    el.scrollLeft = bloco.offsetLeft + a.cx * zoomRef.current - el.clientWidth / 2;
    el.scrollTop = bloco.offsetTop + a.cy * zoomRef.current - el.clientHeight / 2;
  };
  function irParaArea(a: Area, zoomMaximo = ZOOM_MAX) {
    const el = area.current;
    if (!el) return;
    const v = enquadrar(a, { w: el.clientWidth, h: el.clientHeight }, { min: ZOOM_MIN_INFINITO, max: zoomMaximo });
    alvoVista.current = { cx: v.cx, cy: v.cy };
    if (Math.abs(v.z - zoomRef.current) < 0.001) { centrarNoAlvo(); return; }
    zoomRef.current = v.z;
    setZoom(v.z);
  }
  useLayoutEffect(centrarNoAlvo, [zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  // O que está na tela agora (para "Lugar", para guardar e para abrir ali da próxima vez).
  useEffect(() => {
    const el = area.current;
    if (!infinito || !el || !larguraArea) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const medir = () => {
      const bloco = el.querySelector<HTMLElement>(".caderno-folha-bloco"), z = zoomRef.current;
      if (!bloco) return;
      setVista({ x: Math.round((el.scrollLeft - bloco.offsetLeft) / z), y: Math.round((el.scrollTop - bloco.offsetTop) / z), w: Math.round(el.clientWidth / z), h: Math.round(el.clientHeight / z) });
    };
    const depois = () => { clearTimeout(id); id = setTimeout(medir, 180); };
    depois();
    el.addEventListener("scroll", depois, { passive: true });
    return () => { clearTimeout(id); el.removeEventListener("scroll", depois); };
  }, [infinito, larguraArea, alturaArea, zoom]);
  const quadro = infinito ? paginas[0] : undefined;
  const lugares = lugaresDe(quadro?.papel);
  const tudoDoQuadro = (): Area | null => {
    const c = quadro && contornoDoQuadro(quadro.id)?.caixa;
    return c ? { x: c.x0, y: c.y0, w: Math.max(1, c.x1 - c.x0), h: Math.max(1, c.y1 - c.y0) } : null;
  };
  const lugarAqui = infinito ? lugarAtual(vista, lugares, tudoDoQuadro()) : null;
  const guardarLugares = (l: Lugar[]) => { if (quadro) void salvar({ ...quadro, papel: { ...(quadro.papel as object), lugares: l } }); };
  const verInteiro = () => {
    const a = tudoDoQuadro();
    if (a) irParaArea({ x: a.x - a.w * 0.06 - 20, y: a.y - a.h * 0.06 - 20, w: a.w * 1.12 + 40, h: a.h * 1.12 + 40 }, 1);
  };
  // Ao abrir, a tela volta para onde a pessoa parou; sem isso, começa no meio do que já foi feito (ou no meio do quadro, se vazio).
  const quadroCentrado = useRef(false);
  useLayoutEffect(() => {
    if (!infinito || quadroCentrado.current || !larguraArea) return;
    const p = paginas[0], el = area.current;
    if (!p || !el || !cenas[p.id]) return;
    const bloco = el.querySelector<HTMLElement>(`#pg-${p.id}`);
    if (!bloco) return;
    quadroCentrado.current = true;
    if (vistaInicial.current) { irParaArea(vistaInicial.current); return; }
    const m = medidaDe(p.tamanho);
    const c = contornoDoQuadro(p.id)?.centro ?? { x: m.largura / 2, y: m.altura / 2 };
    const esc = larguraNaTela(p) / m.largura;
    el.scrollLeft = bloco.offsetLeft + c.x * esc - el.clientWidth / 2;
    el.scrollTop = bloco.offsetTop + c.y * esc - el.clientHeight / 2;
  });
  // Ao mudar o tamanho da área, a rotação do iPad ou o modo, volta a encaixar na página atual.
  const selIdRef = useRef(selId);
  selIdRef.current = selId;
  useLayoutEffect(() => {
    if (!paginando) return;
    const el = area.current;
    const b = el?.querySelector<HTMLElement>(`#pg-${selIdRef.current}`);
    if (!el || !b) return;
    if (lateral) el.scrollLeft = b.offsetLeft; else el.scrollTop = b.offsetTop;
  }, [larguraArea, alturaArea, paginando, lateral, encaixeEf]);

  // Na largura toda, a folha muda de altura com a largura da tela (girou o iPad, abriu o painel):
  // o trecho que estava no alto continua no alto.
  const ancora = useRef<{ id: string; parte: number } | null>(null);
  useLayoutEffect(() => {
    if (paginandoRef.current || infinito || !larguraArea) return;
    const el = area.current, a = ancora.current ?? { id: selIdRef.current, parte: 0 };
    const b = el?.querySelector<HTMLElement>(`#pg-${a.id}`);
    if (el && b) el.scrollTop = b.offsetTop + a.parte * b.offsetHeight;
  }, [larguraArea, encaixeEf, infinito]);

  // Imagens: carrega os bytes do cofre (data URL) de cada imagem das cenas.
  useEffect(() => {
    const ids = new Set<string>();
    for (const c of Object.values(cenas)) for (const el of c.elementos) if (el.tipo === "imagem") ids.add(el.anexoId);
    // A folha própria (PDF ou imagem importada como página) também é uma imagem do cofre.
    for (const p of paginas) { const f = folhaDe(p); if (f.modelo === "proprio" && f.anexoId) ids.add(f.anexoId); }
    for (const id of ids) {
      if (!id || imagemUrls[id] || carregandoImg.current.has(id)) continue;
      carregandoImg.current.add(id);
      api.imagemAnexo(id).then((url) => setImagemUrls((u) => ({ ...u, [id]: url })), () => carregandoImg.current.delete(id));
    }
  }, [cenas, imagemUrls, paginas]);

  const inserirImagem = async (b: Blob, nome: string, fracao = 0.5) => {
    const pid = selId || paginas[0]?.id;
    if (!pid) return;
    try {
      const base64 = await blobParaBase64(b);
      if (!base64) return;
      const { w, h } = await tamanhoImagem(b);
      const anexo = await api.anexarBytes(pid, nome, base64);
      const pg = paginas.find((p) => p.id === pid);
      const m = medidaDe(pg?.tamanho ?? "a4");
      let largura = m.largura * fracao;
      let altura = largura * (h / w);
      const maxAlt = m.altura * 0.6;
      if (altura > maxAlt) { altura = maxAlt; largura = altura * (w / h); }
      // No quadro, entra no meio do que está na tela (antes ia para o alto do quadro, longe da vista).
      if (ehInfinito(pg?.tamanho ?? "")) { const l = Math.min(700, 1400 * fracao); altura = l * (h / w); largura = l; }
      const meio = ehInfinito(pg?.tamanho ?? "") ? meioDaVista() : null;
      const img: Imagem = { tipo: "imagem", id: crypto.randomUUID(), x: meio ? Math.max(20, meio.x - largura / 2) : (m.largura - largura) / 2, y: meio ? Math.max(20, meio.y - altura / 2) : 90, largura, altura, anexoId: anexo.id };
      setImagemUrls((u) => ({ ...u, [anexo.id]: `data:${b.type || "image/png"};base64,${base64}` }));
      mudarCena(pid, { elementos: [...(cenasRef.current[pid]?.elementos ?? []), img] });
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  // Importar PDF ou imagens como páginas para anotar: cada página vira uma página do
  // caderno com a folha própria (a imagem da página de fundo). Entram onde a pessoa escolheu.
  const [importando, setImportando] = useState<string | null>(null);
  const importarArquivos = async (lista: File[], onde: OndeNova) => {
    const ti = t.adicionar;
    const arquivos = lista.filter((f) => ehPdf(f) || ehImagem(f));
    if (!arquivos.length) { recado(ti.importarNada); return; }
    const i = sel ? paginas.findIndex((p) => p.id === sel.id) : -1;
    const ultima = paginas[paginas.length - 1];
    const antesDe = onde === "fim" || i < 0 ? ultima : onde === "depois" ? paginas[i] : paginas[i - 1];
    const depoisDe = onde === "fim" || i < 0 ? undefined : onde === "depois" ? paginas[i + 1] : paginas[i];
    setImportando(ti.preparando);
    const { abrirPdf } = await import("@orbita/leitor");
    // Primeiro abre tudo e conta as páginas (para a ordem); depois cria uma a uma.
    type Fonte = { arq: File; nome: string; pdf?: Awaited<ReturnType<typeof abrirPdf>>; paginas: number };
    const fontes: Fonte[] = [];
    let cortou = false;
    for (const arq of arquivos) {
      try {
        if (ehPdf(arq)) {
          const pdf = await abrirPdf(await arq.arrayBuffer());
          if (pdf.total > MAXIMO_PAGINAS) cortou = true;
          fontes.push({ arq, nome: nomeSemExtensao(arq.name), pdf, paginas: Math.min(pdf.total, MAXIMO_PAGINAS) });
        } else fontes.push({ arq, nome: nomeSemExtensao(arq.name), paginas: 1 });
      } catch {
        setErro(ti.importarErro(arq.name));
      }
    }
    const total = fontes.reduce((n, f) => n + f.paginas, 0);
    const ordens = ordensEntre(antesDe?.ordem, depoisDe?.ordem, total);
    let feitas = 0;
    let primeira = "";
    const criar = async (base64: string, tipo: string, nomeAnexo: string, largura: number, altura: number, titulo: string) => {
      const anexo = await api.anexarBytes(caderno.id, nomeAnexo, base64);
      setImagemUrls((u) => ({ ...u, [anexo.id]: `data:${tipo};base64,${base64}` }));
      const pg = await api.salvarPaginaCaderno({ id: "", cadernoId: caderno.id, ordem: ordens[feitas], tamanho: tamanhoImportado(largura, altura), papel: { ...papelPadrao(), modelo: "proprio", anexoId: anexo.id }, titulo: "", marcado: false, criadoEm: 0 });
      // Ao criar, o banco não grava o título: grava depois.
      await api.salvarPaginaCaderno({ ...pg, titulo });
      primeira ||= pg.id;
      feitas += 1;
      return anexo.id;
    };
    try {
      for (const f of fontes) {
        if (f.pdf) {
          try {
            for (let n = 1; n <= f.paginas; n++) {
              setImportando(ti.importandoPagina(feitas + 1, total));
              const { canvas, largura, altura } = await f.pdf.desenhar(n, 1800);
              const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
              canvas.width = 0; canvas.height = 0;
              if (!blob) continue;
              const anexoId = await criar(await blobParaBase64(blob), "image/jpeg", `${f.nome} p${n}.jpg`, largura, altura, f.paginas > 1 ? ti.tituloPagina(f.nome, n) : f.nome);
              // O que está escrito na página, para a procura achar.
              const letras = await f.pdf.texto(n).catch(() => "");
              if (letras) await api.gravarValor(`caderno.texto-anexo.${anexoId}`, letras.slice(0, 30_000)).catch(() => {});
            }
          } finally {
            await f.pdf.fechar();
          }
        } else {
          setImportando(ti.importandoPagina(feitas + 1, total));
          const u = URL.createObjectURL(f.arq);
          try {
            const dataUrl = await reduzirImagem(u, 2200);
            const b = await (await fetch(dataUrl)).blob();
            const { w, h } = await tamanhoImagem(b);
            await criar(dataUrl.split(",")[1] ?? "", b.type || "image/jpeg", f.arq.name, w, h, f.nome);
          } finally { URL.revokeObjectURL(u); }
        }
      }
      recado(cortou ? ti.importadoCortado(feitas, MAXIMO_PAGINAS) : ti.importado(feitas));
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      setImportando(null);
      if (primeira) { setSelId(primeira); rolarPara.current = primeira; }
      await carregar();
      avisarMudanca();
    }
  };

  // Insere o que a IA criou: imagem normal é reduzida (JPEG); adesivo mantém o
  // PNG original para preservar a transparência, e entra menor.
  const inserirDaIa = async (dataUrl: string, tipo: "imagem" | "adesivo") => {
    const url = tipo === "imagem" ? await reduzirImagem(dataUrl, 1280) : dataUrl;
    const blob = await (await fetch(url)).blob();
    await inserirImagem(blob, tipo === "adesivo" ? "adesivo.png" : "imagem.jpg", tipo === "adesivo" ? 0.28 : 0.5);
    setIaAberta(false);
  };
  // Adesivo pronto da galeria: busca o PNG empacotado e insere como figura
  // (pequeno, com a transparência preservada). Vai para o cofre como as demais.
  const inserirAdesivo = async (id: string) => {
    try {
      const blob = await (await fetch(urlAdesivo(id))).blob();
      await inserirImagem(blob, `${id}.png`, 0.22);
      setAdesivosAberto(false);
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  const inserirRef = useRef(inserirImagem);
  inserirRef.current = inserirImagem;
  // Colar imagem (Ctrl + V) com o caderno aberto.
  useEffect(() => {
    const aoColar = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      // O que foi copiado no próprio caderno volta como desenho (não como imagem).
      if (copiaRef.current.colar(e)) return;
      // Tudo é lido agora (depois do evento o sistema apaga), e usado em seguida.
      const pedido = coladoDoEvento(e.clipboardData);
      e.preventDefault();
      void pedido.then((c) => usarColadoRef.current(c));
    };
    document.addEventListener("paste", aoColar);
    return () => document.removeEventListener("paste", aoColar);
  }, []);

  // Desfazer volta a última coisa feita, em qualquer página (e leva até ela, se não estiver à vista).
  const paraDesfazer = paginaDoPasso(historia, -1);
  const paraRefazer = paginaDoPasso(historia, 1);
  const andar = (passo: -1 | 1) => {
    if (andarNoTexto(passo)) return;
    const pid = passo < 0 ? paraDesfazer : paraRefazer;
    const h = pid ? historia[pid] : undefined;
    if (!pid || !h) return;
    const i = h.i + passo;
    const nova = comDocumento(pid, h.pilha[i]);
    setHistoria((hs) => ({ ...hs, [pid]: { ...h, i } }));
    setCenas((m) => ({ ...m, [pid]: nova }));
    agendarSalvarCena(pid, nova);
    if (pid !== selId) irParaRef.current(pid);
  };
  // Enquanto a pessoa digita, o Desfazer é primeiro o do texto.
  const textoAtivo = useTextoAtivo();
  const podeDesfazer = !!textoAtivo?.desfazer || paraDesfazer !== null;
  const podeRefazer = !!textoAtivo?.refazer || paraRefazer !== null;

  const salvar = async (pg: PaginaCaderno) => {
    setPaginas((ps) => ps.map((x) => (x.id === pg.id ? pg : x)));
    try {
      await api.salvarPaginaCaderno(pg);
    } catch (e) {
      setErro(mensagem(e));
      await carregar();
    }
  };
  // Página a mostrar assim que aparecer na lista (depois de criada).
  const rolarPara = useRef("");
  const criando = useRef(false);
  /** Ordem de uma página nova (antes ou depois de `ref`, ou no fim = 0, que o banco resolve). */
  const ordemPara = (onde: OndeNova, ref: PaginaCaderno | undefined): number => {
    const i = ref ? paginas.findIndex((p) => p.id === ref.id) : -1;
    if (onde === "fim" || i < 0) return 0;
    const os = paginas.map((p) => p.ordem);
    if (onde === "depois") return i + 1 < os.length ? (os[i] + os[i + 1]) / 2 : 0;
    if (i > 0) return (os[i - 1] + os[i]) / 2;
    const v = os[0] > 0 ? os[0] / 2 : os[0] - 1;
    return v === 0 ? -1 : v;
  };
  const adicionar = async (rolar = true, onde: OndeNova = "fim", tamanhoNovo?: string, papelNovo?: Papel) => {
    if (criando.current) return; // evita criar duas de uma vez (toque duplo, rolagem)
    criando.current = true;
    try {
      // A página nova herda a folha e o tamanho da página de referência (a atual, ou a
      // última quando vai no fim): mantém o estilo do caderno. A capa nunca é herdada.
      const base = onde === "fim" ? paginas[paginas.length - 1] : sel;
      const mf = modeloDeFolha(base, paginas);
      const papel = papelNovo ?? (mf ? semCapa(folhaDe(mf)) : papelPadrao());
      const tam = tamanhoNovo ?? (base && base.tamanho !== "infinito" ? base.tamanho : "a4");
      const nova = await api.salvarPaginaCaderno({ id: "", cadernoId: caderno.id, ordem: ordemPara(onde, base), tamanho: tam, papel, titulo: "", marcado: false, criadoEm: 0 });
      if (nova?.id && rolar) { setSelId(nova.id); rolarPara.current = nova.id; }
      await carregar();
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      criando.current = false;
    }
  };
  /** Duplica a página logo depois dela (com tudo o que tem). */
  const duplicar = async (id: string) => {
    const pg = paginas.find((p) => p.id === id);
    if (!pg) return;
    try {
      const nova = await api.salvarPaginaCaderno({ ...pg, id: "", ordem: ordemPara("depois", pg), titulo: pg.titulo, marcado: false, criadoEm: 0 });
      const cena = cenasRef.current[id];
      if (cena) await api.salvarCenaCaderno(nova.id, serializarCena(cena));
      if (pg.titulo) await api.salvarPaginaCaderno({ ...nova, titulo: pg.titulo });
      await carregar();
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  /** Leva a página para a posição `para` (0 = a primeira), arrastando na visão das páginas. */
  const moverPaginaPara = async (id: string, para: number) => {
    const pg = paginas.find((p) => p.id === id);
    if (!pg) return;
    const resto = paginas.filter((p) => p.id !== id);
    const [ordem] = ordensEntre(resto[para - 1]?.ordem, resto[para]?.ordem, 1);
    // Mostra já na ordem nova; o banco confirma em seguida.
    const nova = [...resto.slice(0, para), { ...pg, ordem }, ...resto.slice(para)];
    setPaginas(nova);
    await salvar({ ...pg, ordem });
    await carregar();
  };
  /** Passa a página uma posição para trás (−1) ou para a frente (+1). */
  const moverPagina = async (id: string, passo: -1 | 1) => {
    const i = paginas.findIndex((p) => p.id === id);
    const j = i + passo;
    if (i < 0 || j < 0 || j >= paginas.length) return;
    const os = paginas.map((p) => p.ordem);
    let nova: number;
    if (passo < 0) nova = j > 0 ? (os[j - 1] + os[j]) / 2 : os[j] > 0 ? os[j] / 2 : os[j] - 1;
    else nova = j + 1 < os.length ? (os[j] + os[j + 1]) / 2 : os[j] + 1;
    if (nova === 0) nova = -1;
    await salvar({ ...paginas[i], ordem: nova });
    await carregar();
  };
  useEffect(() => {
    const id = rolarPara.current;
    if (!id || !paginas.some((p) => p.id === id)) return;
    rolarPara.current = "";
    irParaRef.current(id);
  }, [paginas]);
  // Puxar além da última página cria uma nova (como no GoodNotes), mas só se a
  // última já tem algo: se ela está vazia, não cria outra (sem duplicar).
  const ultimaVazia = (() => {
    const ult = paginas[paginas.length - 1];
    if (!ult) return false;
    const c = cenas[ult.id];
    return !ult.titulo && !!c && c.elementos.length === 0;
  })();
  // Enquanto a pessoa puxa, um "fantasma" da página nova cresce junto com o
  // dedo (sem animação: só o tamanho acompanha). Passou do limiar e soltou,
  // cria; voltou antes de soltar, não cria. Mexe direto no DOM (sem re-render
  // a cada quadro da rolagem, que no iPad pesaria).
  const puxarRef = useRef<HTMLDivElement>(null);
  const fantasmaRef = useRef<HTMLDivElement>(null);
  const puxado = useRef(0);
  const dedosNaTela = useRef(0);
  const ociosoTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const podePuxar = () => !infinito && paginas.length > 0 && !ultimaVazia && !!cenas[paginas[paginas.length - 1].id];
  const medirPuxado = () => {
    const el = area.current, sp = puxarRef.current;
    if (!el || !sp) return 0;
    const rEl = el.getBoundingClientRect(), rSp = sp.getBoundingClientRect();
    const total = lateral ? sp.offsetWidth : sp.offsetHeight;
    const visivel = Math.min(total, Math.max(0, lateral ? rEl.right - rSp.left : rEl.bottom - rSp.top));
    // Só conta o que a pessoa puxou de verdade: se a última página é mais curta que a tela
    // (painel aberto, folha pequena), esta área já aparece com a página parada no alto, e isso
    // não é puxar. Vale o quanto a última página já passou do começo da tela.
    const ult = sp.previousElementSibling?.getBoundingClientRect();
    const passou = ult ? Math.max(0, lateral ? rEl.left - ult.left : rEl.top - ult.top) : visivel;
    const puxadoPx = Math.min(visivel, passou);
    const frac = total > 0 ? puxadoPx / total : 0;
    puxado.current = frac;
    const g = fantasmaRef.current;
    if (g) {
      if (lateral) { g.style.width = `${Math.round(puxadoPx)}px`; g.style.height = ""; }
      else { g.style.height = `${Math.round(puxadoPx)}px`; g.style.width = ""; }
      g.dataset.pronto = frac >= LIMIAR_PUXAR ? "1" : "0";
    }
    return frac;
  };
  /** Soltou depois de puxar o bastante: cria a página nova e vai para ela. */
  const soltarPuxado = () => {
    if (medirPuxado() >= LIMIAR_PUXAR && podePuxar() && !criando.current) { void adicionar(); return true; }
    return false;
  };
  const soltarRef = useRef(soltarPuxado);
  soltarRef.current = soltarPuxado;
  // A página que está na tela vira a "atual": é nela que a folha, o desfazer e
  // a régua agem (antes ficava presa à primeira página tocada).
  const quadroRolar = useRef(0);
  const marcarPaginaVisivel = () => {
    const el = area.current;
    if (!el) return;
    const ini = iniciosPaginas();
    if (!ini.length) return;
    const topo = posicaoRolagem();
    const k = paginaNaPosicao(topo, ini), b = el.querySelectorAll<HTMLElement>(".caderno-folha-bloco")[k];
    if (b && paginas[k]) ancora.current = { id: paginas[k].id, parte: (topo - ini[k]) / Math.max(1, lateral ? b.offsetWidth : b.offsetHeight) };
    const meio = topo + (lateral ? el.clientWidth : el.clientHeight) / 2;
    const pg = paginas[paginaNaPosicao(meio, ini)];
    if (pg && pg.id !== selIdRef.current) setSelId(pg.id);
  };
  const aoRolar = () => {
    medirPuxado();
    if (!quadroRolar.current) quadroRolar.current = requestAnimationFrame(() => { quadroRolar.current = 0; marcarPaginaVisivel(); });
    clearTimeout(ociosoTimer.current);
    // Roda do mouse, teclado ou rolagem que segue depois de soltar: decide
    // quando a rolagem para. Com o dedo na tela, espera ele sair.
    if (dedosNaTela.current === 0) ociosoTimer.current = setTimeout(() => {
      if (soltarRef.current()) return;
      if (paginandoRef.current && !anim.current) alinharRef.current.alinharAoMaisPerto();
    }, 280);
  };
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const conta = (ev: TouchEvent) => { dedosNaTela.current = ev.touches.length; };
    const solta = (ev: TouchEvent) => { dedosNaTela.current = ev.touches.length; };
    el.addEventListener("touchstart", conta, { passive: true });
    el.addEventListener("touchend", solta, { passive: true });
    el.addEventListener("touchcancel", solta, { passive: true });

    return () => {
      el.removeEventListener("touchstart", conta);
      el.removeEventListener("touchend", solta);
      el.removeEventListener("touchcancel", solta);
      clearTimeout(ociosoTimer.current);
    };
  }, [infinito]);
  // Página nova (ou mudança de modo): o fantasma volta a medir do zero.
  useLayoutEffect(() => { medirPuxado(); });
  const apagar = async (id: string) => {
    try {
      await api.excluirPaginaCaderno(id);
      await carregar();
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  const aplicarFolha = async (papel: Papel, alvo: AlvoFolha) => {
    setEditor(false);
    let alvos: PaginaCaderno[];
    if (alvo === "todas") alvos = paginas;
    else if (alvo === "atual") alvos = sel ? [sel] : [];
    else alvos = paginas.slice(Math.max(0, alvo.de - 1), alvo.ate); // intervalo (1-based, inclusivo)
    try {
      // Folha aplicada a várias páginas nunca leva a capa; a página-capa mantém a dela.
      for (const pg of alvos) {
        // Página importada (PDF ou imagem) mantém o fundo quando a folha vai para várias páginas.
        if (alvo !== "atual" && folhaDe(pg).modelo === "proprio") continue;
        const capa = alvo === "atual" ? (papel as PapelPagina).capa : capaDaPagina(pg);
        const { texto: _texto, ...folha } = semCapa(papel) as PapelPagina;
        const lugares = lugaresDe(pg.papel), fotos = fotosDe(pg.papel);
        // O que é da página, e não da folha, fica como está: ser de texto e os lugares do quadro.
        await api.salvarPaginaCaderno({ ...pg, papel: { ...folha, ...(capa ? { capa } : {}), ...(ehPaginaTexto(pg) ? { texto: true } : {}), ...(lugares.length ? { lugares } : {}), ...(fotos.length ? { fotos } : {}) } });
      }
      await carregar();
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  const irPara = (id: string, suave = false) => {
    setSelId(id);
    const el = area.current;
    const b = el?.querySelector<HTMLElement>(`#pg-${id}`);
    if (!el || !b) return;
    rolarAte(Math.max(0, lateral ? b.offsetLeft : b.offsetTop), suave);
  };
  // O que a procura achou: vai até lá e marca as palavras por uns segundos.
  const [apagados, setApagados] = useState(false);
  useAchado(caderno.id, paginas.length > 0, (a) => {
    setVisaoPaginas(false);
    if (!infinito) irPara(a.paginaId);
    if (a.onde !== "folha" && a.onde !== "texto") return;
    let chegou = !infinito;
    void mostrarAchado(() => area.current, () => {
      // Quadro: primeiro traz a caixa inteira para a tela.
      if (!chegou) {
        const el = cenasRef.current[a.paginaId]?.elementos.find((x) => x.id === a.elementoId), l = el && limitesDoElemento(el, MEDIDA);
        if (!l || !quadroCentrado.current) return null;
        chegou = true;
        irParaArea({ x: l.x - 120, y: l.y - 120, w: l.largura + 240, h: l.altura + 240 }, 1);
        return null;
      }
      return document.getElementById(`pg-${a.paginaId}`);
    }, a, () => montado.current);
  });
  const irParaRef = useRef(irPara);
  irParaRef.current = irPara;
  // Com a folha travada, troca de página pelos botões (ou pelo índice).
  const indiceSel = Math.max(0, paginas.findIndex((p) => p.id === selId));
  const irRelativo = (passo: number) => {
    const alvo = paginas[indiceSel + passo];
    if (alvo) irPara(alvo.id, true);
  };

  // A cor escolhida vale para o próximo traço e também muda o que está selecionado (ou o texto aberto).
  const porCor = (c: string) => {
    usarCor(c);
    if (ehSelecao && selIds.length) recolorirSelecao(c);
    if (ehTexto && editandoTexto) recolorTextoEditando(c);
  };
  const importarRef = useRef<HTMLInputElement>(null);

  const apresentar = () => {
    antesDeApresentar.current = ferramenta;
    setPainel(null); setVisaoPaginas(false); fecharBalao();
    escolherFerramenta("laser");
    if (zoomRef.current !== 1) voltarZoom();
    setTelaLimpa(true); setApresentando(true);
    // Tela cheia quando o aparelho deixa (o iPad não deixa no navegador; a página aparece do mesmo jeito).
    try { void document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* sem tela cheia */ }
    recado(t.apresentar.entrou);
  };
  const sairDeApresentar = () => {
    setApresentando(false); setTelaLimpa(false);
    escolherFerramenta(antesDeApresentar.current);
    try { if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {}); } catch { /* sem tela cheia */ }
  };
  const sairDeApresentarRef = useRef(sairDeApresentar);
  sairDeApresentarRef.current = sairDeApresentar;
  useEffect(() => {
    if (!apresentando) return;
    document.body.classList.add("caderno-apresentando");
    // Saiu da tela cheia pelo sistema (Esc, gesto): sai do modo de apresentar junto.
    let entrouCheia = !!document.fullscreenElement;
    const aoMudar = () => { if (document.fullscreenElement) entrouCheia = true; else if (entrouCheia) sairDeApresentarRef.current(); };
    document.addEventListener("fullscreenchange", aoMudar);
    return () => { document.body.classList.remove("caderno-apresentando"); document.removeEventListener("fullscreenchange", aoMudar); };
  }, [apresentando]);

  // Gestos (dois dedos desfazem, três refazem…) e atalhos de teclado.
  gestoRef.current = (a, x, y) => {
    if (a === "desfazer") { if (podeDesfazer) { andar(-1); recado(t.gestos.desfeito); } else recado(t.gestos.nadaDesfazer); }
    else if (a === "refazer") { if (podeRefazer) { andar(1); recado(t.gestos.refeito); } else recado(t.gestos.nadaRefazer); }
    else if (a === "tela-limpa") { if (apresentando) sairDeApresentar(); else { if (!telaLimpa) recado(t.gestos.telaLimpa); setTelaLimpa(!telaLimpa); } }
    else if (a === "zoom") {
      const el = area.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (zoomRef.current > 1.05) aplicarZoom(1, el.clientWidth / 2, el.clientHeight / 2);
      else aplicarZoom(2, x - r.left, y - r.top);
    }
  };
  const tecladoRef = useRef<(e: KeyboardEvent) => void>(() => {});
  tecladoRef.current = (e: KeyboardEvent) => {
    const alvo = e.target as HTMLElement | null;
    if (alvo?.closest?.("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (e.key === "Escape" && balao) return; // o balão fecha primeiro
    if (e.key === "Escape" && apresentando) { sairDeApresentar(); return; }
    if (e.key === "Escape" && telaLimpa) { setTelaLimpa(false); return; }
    // Apresentando: as setas e o espaço viram a página, como num passador de slides.
    if (apresentando && !ctrl && !e.altKey && (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " " || e.key === "ArrowLeft" || e.key === "ArrowUp")) {
      e.preventDefault(); irRelativo(e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1); return;
    }
    if (ctrl && k === "f" && !e.shiftKey && !e.altKey) { const de = document.querySelector<HTMLElement>(".cad-onde[aria-haspopup]"); if (de) { e.preventDefault(); e.stopPropagation(); abrirBalaoEm("procurar", de); } return; }
    // Tudo o que está na página, com qualquer ferramenta na mão (e nunca os botões da tela).
    if (ctrl && k === "a" && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const ids = sel ? (cenas[sel.id]?.elementos ?? []).map((x) => x.id) : [];
      if (sel && ids.length) { if (!ehSelecao) setFerramenta("selecao"); setSelPid(sel.id); setSelIds(ids); }
      return;
    }
    if (ctrl && k === "z" && !e.shiftKey) { e.preventDefault(); andar(-1); return; }
    if (ctrl && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); andar(1); return; }
    const el = area.current;
    if (ctrl && (e.key === "=" || e.key === "+") && el) { e.preventDefault(); aplicarZoom(zoomRef.current * 1.25, el.clientWidth / 2, el.clientHeight / 2); return; }
    if (ctrl && e.key === "-" && el) { e.preventDefault(); aplicarZoom(zoomRef.current / 1.25, el.clientWidth / 2, el.clientHeight / 2); return; }
    if (ctrl && e.key === "0") { e.preventDefault(); voltarZoom(); return; }
    if (!ctrl && !e.altKey && (e.key === "PageDown" || e.key === "PageUp")) { e.preventDefault(); irRelativo(e.key === "PageDown" ? 1 : -1); return; }
    if (e.key === "Escape" && maoFixa) { setMaoFixa(false); return; }
    // Letras das ferramentas, mão fixa, duplicar, primeira e última página (atalhosCaderno.ts).
    const a = acaoDaTecla(e);
    if (!a) return;
    e.preventDefault();
    if (a.tipo === "ferramenta") { setMaoFixa(false); escolherFerramenta(a.ferramenta); }
    else if (a.tipo === "maoFixa") { if (!maoFixa) recado(t.maoFixa); setMaoFixa(!maoFixa); }
    else if (a.tipo === "duplicar") duplicarSelecao();
    else if (a.tipo === "primeira" && paginas[0]) irPara(paginas[0].id, true);
    else if (a.tipo === "ultima" && paginas.length) irPara(paginas[paginas.length - 1].id, true);
  };
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => tecladoRef.current(e);
    // Na captura: o caderno decide antes dos atalhos do app (Ctrl + e Ctrl − são o zoom aqui, não a letra do app).
    window.addEventListener("keydown", ouvir, true);
    return () => window.removeEventListener("keydown", ouvir, true);
  }, [infinito]);

  // Mão: segurar o Espaço (ou a mão fixa, tecla H) e arrastar move a página; o botão do
  // meio do mouse também. A caneta do Windows virada (ponta de borracha) ou com o botão
  // lateral apaga, sem trocar a ferramenta escolhida.
  const [maoFixa, setMaoFixa] = useState(false);
  const [maoEspaco, setMaoEspaco] = useState(false);
  const [arrastandoMao, setArrastandoMao] = useState(false);
  const maoRef = useRef(false);
  maoRef.current = maoFixa || maoEspaco;
  const antesDaCaneta = useRef<FerramentaUI | null>(null);
  useEffect(() => {
    // O Espaço vira a mão no caderno e nas barras dele (depois de tocar numa ferramenta, o
    // foco fica no botão; ali o Enter continua apertando o botão). Em campos, janelas,
    // menus e no resto do app, o Espaço segue escrevendo e apertando botões.
    const vale = (el: EventTarget | null) => {
      const h = el as HTMLElement | null;
      if (!h || h === document.body || h === document.documentElement) return true;
      if (h.closest?.("input, textarea, select, [contenteditable='true'], [role='dialog'], [role='menu'], [role='listbox']")) return false;
      return !!h.closest?.(".caderno-rolagem, .cad-margem, .cad-alto");
    };
    const desce = (e: KeyboardEvent) => {
      if (!ehEspaco(e) || e.ctrlKey || e.metaKey || e.altKey || !vale(e.target)) return;
      // O Espaço não rola a página nem aperta o botão da ferramenta em foco.
      e.preventDefault();
      e.stopPropagation();
      espacoNaMao = true;
      if (!e.repeat) setMaoEspaco(true);
    };
    let espacoNaMao = false;
    const sobe = (e: KeyboardEvent) => {
      if (!ehEspaco(e)) return;
      if (espacoNaMao) { e.preventDefault(); e.stopPropagation(); espacoNaMao = false; }
      setMaoEspaco(false);
    };
    const sair = () => setMaoEspaco(false);
    window.addEventListener("keydown", desce, true);
    window.addEventListener("keyup", sobe, true);
    window.addEventListener("blur", sair);
    return () => { window.removeEventListener("keydown", desce, true); window.removeEventListener("keyup", sobe, true); window.removeEventListener("blur", sair); };
  }, []);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let arrasto: { id: number; x: number; y: number; esq: number; topo: number } | null = null;
    const desce = (e: PointerEvent) => {
      // Caneta apagando: a borracha vale só enquanto ela encosta.
      if (canetaApagando(e) && !arrasto) {
        if (ferramentaRef.current !== "borracha") {
          antesDaCaneta.current = ferramentaRef.current;
          flushSync(() => setFerramenta("borracha"));
        }
        return;
      }
      if (!(maoRef.current || e.button === 1)) return;
      if ((e.target as HTMLElement | null)?.closest?.("button, input, select, textarea, [contenteditable='true']")) return;
      e.preventDefault();
      e.stopPropagation();
      arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY, esq: el.scrollLeft, topo: el.scrollTop };
      try { el.setPointerCapture(e.pointerId); } catch { /* ok */ }
      setArrastandoMao(true);
    };
    const move = (e: PointerEvent) => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      e.preventDefault();
      e.stopPropagation();
      el.scrollLeft = arrasto.esq - (e.clientX - arrasto.x);
      el.scrollTop = arrasto.topo - (e.clientY - arrasto.y);
    };
    const sobe = (e: PointerEvent) => {
      if (arrasto && e.pointerId === arrasto.id) {
        e.stopPropagation();
        arrasto = null;
        setArrastandoMao(false);
      }
    };
    // Soltou a caneta que apagava: volta a ferramenta de antes.
    const soltaCaneta = (e: PointerEvent) => {
      if (e.pointerType !== "pen" || !antesDaCaneta.current) return;
      const f = antesDaCaneta.current;
      antesDaCaneta.current = null;
      setTimeout(() => setFerramenta(f), 0);
    };
    // O botão do meio abre a "rolagem automática" do Windows: aqui não.
    const meio = (e: MouseEvent) => { if (e.button === 1) e.preventDefault(); };
    el.addEventListener("pointerdown", desce, true);
    el.addEventListener("pointermove", move, true);
    el.addEventListener("pointerup", sobe, true);
    el.addEventListener("pointercancel", sobe, true);
    el.addEventListener("mousedown", meio);
    window.addEventListener("pointerup", soltaCaneta);
    window.addEventListener("pointercancel", soltaCaneta);
    return () => {
      el.removeEventListener("pointerdown", desce, true);
      el.removeEventListener("pointermove", move, true);
      el.removeEventListener("pointerup", sobe, true);
      el.removeEventListener("pointercancel", sobe, true);
      el.removeEventListener("mousedown", meio);
      window.removeEventListener("pointerup", soltaCaneta);
      window.removeEventListener("pointercancel", soltaCaneta);
    };
  }, [infinito, visaoPaginas]);

  // Copiar, recortar, colar e duplicar o que está selecionado (traços, formas, textos e
  // imagens). Fica no Órbita (vale entre páginas e cadernos); no sistema vai só uma marca.
  const duplicarSelecao = () => {
    if (!selPid || !selIds.length) return;
    const els = (cenas[selPid]?.elementos ?? []).filter((e) => selIds.includes(e.id));
    const novos = copiarElementos(els, 20, 20);
    mudarCena(selPid, { elementos: ajustarConectores([...(cenas[selPid]?.elementos ?? []), ...novos], MEDIDA) });
    setSelIds(novos.map((e) => e.id));
  };
  /** Guarda a seleção para colar (no Órbita). Devolve se havia o que copiar. */
  const guardarCopia = (recortar: boolean): boolean => {
    if (!ehSelecao || !selPid || !selIds.length) return false;
    const els = (cenas[selPid]?.elementos ?? []).filter((x) => selIds.includes(x.id));
    if (!els.length) return false;
    areaDeCopia = { els: JSON.parse(JSON.stringify(els)) as Elemento[], pid: selPid, colagens: 0 };
    // Para os outros apps vai a imagem (fundo transparente) e o texto das caixas.
    const texto = textoDosElementos(els);
    areaDeCopia.texto = texto || undefined;
    const copia = areaDeCopia;
    const png = pngDosElementos(els, imagemUrl).then((b) => { if (b) copia.tamanho = b.size; return b; });
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const itens: Record<string, Promise<Blob>> = { "image/png": png.then((b) => b ?? new Blob([], { type: "image/png" })) };
        if (texto) itens["text/plain"] = Promise.resolve(new Blob([texto], { type: "text/plain" }));
        void navigator.clipboard.write([new ClipboardItem(itens)]).catch(() => navigator.clipboard?.writeText?.(texto || MARCA_COPIA).catch(() => {}));
      }
    } catch { /* sem acesso à área de transferência: o desenho continua no Órbita */ }
    if (recortar) apagarSelecao();
    return true;
  };
  /** O que veio da área de transferência é o que copiamos aqui? (texto ou tamanho da imagem iguais). */
  const ehNossaCopia = (c: Colado) => !!areaDeCopia && (
    (c.tipo === "texto" && (c.texto === MARCA_COPIA || (!!areaDeCopia.texto && c.texto.trim() === areaDeCopia.texto))) ||
    (c.tipo === "html" && !!areaDeCopia.texto && c.texto.trim() === areaDeCopia.texto) ||
    (c.tipo === "imagem" && !!areaDeCopia.tamanho && c.blob.size === areaDeCopia.tamanho));
  /** Põe no caderno o que veio de fora: imagem, PDF, texto com formatação ou texto. */
  const usarColado = (c: Colado) => {
    if (ehNossaCopia(c) && colarInterno()) return;
    if (c.tipo === "imagem") void inserirRef.current(c.blob, `colado.${extDeMime(c.blob.type || "image/png")}`);
    else if (c.tipo === "pdf") void importarArquivos([c.arquivo], "depois");
    else if (c.tipo === "html") colarHtml(c.html);
    else if (c.tipo === "texto") colarTexto(c.texto);
    else recado(t.selecao.nadaParaColar);
  };
  const usarColadoRef = useRef(usarColado);
  usarColadoRef.current = usarColado;
  /** Cola o que foi copiado no caderno, na página atual, já selecionado. */
  const colarInterno = (): boolean => {
    if (!areaDeCopia || !sel) return false;
    areaDeCopia.colagens += 1;
    const passo = areaDeCopia.pid === sel.id ? 20 * areaDeCopia.colagens : 0;
    const novos = copiarElementos(areaDeCopia.els, passo, passo);
    mudarCena(sel.id, { elementos: ajustarConectores([...(cenas[sel.id]?.elementos ?? []), ...novos], MEDIDA) });
    setFerramenta("selecao"); setSelPid(sel.id); setSelIds(novos.map((x) => x.id));
    return true;
  };
  const copiaRef = useRef<{ copiar: (e: ClipboardEvent, recortar: boolean) => boolean; colar: (e: ClipboardEvent) => boolean }>({ copiar: () => false, colar: () => false });
  copiaRef.current = {
    copiar: (e, recortar) => {
      if (!guardarCopia(recortar)) return false;
      e.clipboardData?.setData("text/plain", MARCA_COPIA);
      e.preventDefault();
      return true;
    },
    colar: (e) => {
      if (!areaDeCopia) return false;
      const texto = e.clipboardData?.getData("text/plain") ?? "";
      const arquivo = [...(e.clipboardData?.items ?? [])].find((x) => x.kind === "file")?.getAsFile();
      const nossa = texto === MARCA_COPIA || (!!texto && texto.trim() === areaDeCopia.texto) || (!texto && !!arquivo && arquivo.size === areaDeCopia.tamanho);
      if (!nossa) return false; // copiou outra coisa depois
      if (!colarInterno()) return false;
      e.preventDefault();
      return true;
    },
  };
  // Botões Copiar, Recortar e Colar (barra da seleção e toque longo): sem atalho de teclado
  // não há evento de copiar, então escreve e lê a área de transferência direto.
  const copiarPorBotao = (recortar: boolean) => {
    if (!guardarCopia(recortar)) return;
    recado(recortar ? t.selecao.recortado : t.selecao.copiado);
  };
  const colarPorBotao = async () => {
    const c = await lerAreaDeTransferencia().catch((): Colado => ({ tipo: "nada" }));
    // Sem nada de fora, mas com algo copiado aqui: cola o daqui.
    if (c.tipo === "nada" && colarInterno()) return;
    usarColado(c);
  };
  // Barra da imagem: valem para uma imagem selecionada sozinha (venha de onde vier).
  const imagemSel = (() => {
    if (!ehSelecao || !selPid || selIds.length !== 1) return null;
    const el = (cenas[selPid]?.elementos ?? []).find((e) => e.id === selIds[0]);
    return el?.tipo === "imagem" ? { pid: selPid, el } : null;
  })();
  const [editImg, setEditImg] = useState<{ modo: ModoEdicao; pid: string; el: Imagem } | null>(null);
  const trocaRef = useRef<HTMLInputElement>(null);
  const alvoTroca = useRef<{ pid: string; el: Imagem } | null>(null);
  /** Põe bytes novos no lugar da imagem (a antiga continua no cofre; Ctrl + Z volta). */
  const substituirImagem = async (pid: string, el: Imagem, b: Blob, patch: Partial<Imagem> = {}) => {
    try {
      const base64 = await blobParaBase64(b);
      if (!base64) return;
      const anexo = await api.anexarBytes(pid, `imagem.${extDeMime(b.type || "image/png")}`, base64);
      setImagemUrls((u) => ({ ...u, [anexo.id]: `data:${b.type || "image/png"};base64,${base64}` }));
      mudarCena(pid, { elementos: (cenasRef.current[pid]?.elementos ?? []).map((e) => (e.id === el.id ? { ...el, ...patch, anexoId: anexo.id } : e)) });
      recado(t.imagem.feito);
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  const transformarImagem = async (como: "girar" | "espelhar") => {
    if (!imagemSel) return;
    const { pid, el } = imagemSel;
    const u = imagemUrl(el.anexoId);
    if (!u) return;
    try {
      const b = await transformar(await carregarImagem(u), como);
      if (como === "espelhar") { await substituirImagem(pid, el, b); return; }
      const cx = el.x + el.largura / 2, cy = el.y + el.altura / 2;
      await substituirImagem(pid, el, b, { largura: el.altura, altura: el.largura, x: cx - el.altura / 2, y: cy - el.largura / 2 });
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  // Virar texto: a IA lê a letra selecionada e a caixa digitada entra no lugar dela.
  const [lendoLetra, setLendoLetra] = useState(false);
  const letraSel = ehSelecao ? (cenas[selPid]?.elementos ?? []).filter((e): e is Traco => e.tipo === "traco" && e.ferramenta !== "marcatexto" && selIds.includes(e.id)) : [];
  const virarTexto = async () => {
    const pid = selPid, tracos = letraSel;
    const lim = limitesDe(tracos, MEDIDA.altura, MEDIDA.largura);
    if (!lim || lendoLetra) return;
    if (!iaDoCaderno(await api.estadoIa().catch(() => null))) { recado(tm.selecao.semIa); return; }
    setLendoLetra(true);
    try {
      const png = await pngDosElementos(tracos, imagemUrl);
      const pg = paginas.find((p) => p.id === pid);
      const imagem = png && await sobrePapel(png, pg ? resolverCorFolha(folhaDe(pg).corPapel, "#ffffff") : "#ffffff");
      const html = imagem ? htmlDaIa((await api.iaCaderno(t.ia.pedidoLetra, "", [imagem], false)).html).trim() : "";
      const liso = document.createElement("div"); liso.innerHTML = html;
      if (!liso.textContent?.trim()) { recado(tm.selecao.naoLeu); return; }
      const ids = new Set(tracos.map((e) => e.id));
      const cores = new Map<string, number>();
      for (const e of tracos) cores.set(e.cor, (cores.get(e.cor) ?? 0) + e.pontos.length);
      const linhas = Math.max(1, liso.querySelectorAll("p, li, h1, h2, h3, br, tr").length);
      const novo: Texto = {
        tipo: "texto", id: crypto.randomUUID(), x: Math.round(lim.x), y: Math.round(lim.y), largura: Math.round(Math.max(lim.largura + 24, 160)), texto: html,
        cor: [...cores].sort((a, b) => b[1] - a[1])[0][0], tamanho: Math.round(Math.min(28, Math.max(14, lim.altura / (linhas * 1.6)))),
      };
      const c = cenasRef.current[pid] ?? cenaVazia(); // a cena de agora: o que foi escrito enquanto a IA lia fica
      mudarCena(pid, { elementos: ajustarConectores([...c.elementos.filter((e) => !ids.has(e.id)), novo], MEDIDA) });
      setSelPid(pid); setSelIds([novo.id]);
      recado(tm.selecao.virou);
    } catch (e) {
      recado(mensagem(e));
    } finally {
      setLendoLetra(false);
    }
  };
  // Formas fechadas que estão selecionadas: dá para pôr cor por dentro.
  const formasFechadas = ehSelecao ? (cenas[selPid]?.elementos ?? []).filter((e): e is Forma => e.tipo === "forma" && !e.fita && FECHADAS.has(e.forma) && selIds.includes(e.id)) : [];
  const preencherSelecao = (c: string) => mudarCena(selPid, { elementos: (cenas[selPid]?.elementos ?? []).map((e) => (formasFechadas.some((f) => f.id === e.id) ? { ...e, preenche: c || undefined } : e)) });
  const corDaSelecao = ehSelecao ? (cenas[selPid]?.elementos ?? []).find((e) => selIds.includes(e.id) && e.tipo !== "imagem") as Traco | Forma | Texto | undefined : undefined;
  const [iaNaSelecao, setIaNaSelecao] = useState(0);
  // Ligações: um objeto da folha que leva a uma página, a outro caderno ou a um site.
  const [ligando, setLigando] = useState(false);
  const ligacaoSel = ehSelecao ? (cenas[selPid]?.elementos ?? []).find((e) => selIds.includes(e.id) && e.ligacao)?.ligacao : undefined;
  const ligarA = (l: Omit<Ligacao, "id"> | null) => {
    const ligacao = l ? { ...l, id: crypto.randomUUID() } : undefined;
    mudarCena(selPid, { elementos: (cenas[selPid]?.elementos ?? []).map((e) => (selIds.includes(e.id) ? { ...e, ligacao } : e)) });
    recado(ligacao ? t.ligacao.feito(ligacao.nome) : t.ligacao.tirada);
  };
  const [veioDe, setVeioDe] = useState("");
  const seguirRef = useRef<(l: Ligacao) => void>(() => {});
  seguirRef.current = (l) => {
    if (l.tipo === "pagina") {
      if (!paginas.some((p) => p.id === l.alvo)) { recado(t.ligacao.sumiuPagina); return; }
      setVeioDe(selId);
      irPara(l.alvo);
    } else if (l.tipo === "caderno") void api.listarCadernos().then((cs) => { const c = cs.find((x) => x.id === l.alvo); if (c) aoTrocar(c); else recado(t.ligacao.sumiuCaderno); }, (e) => recado(mensagem(e)));
    else { const url = endereco(l.alvo); if (url) void api.abrirEndereco(url).catch((e) => recado(mensagem(e))); }
  };
  const aoSeguir = useCallback((l: Ligacao) => seguirRef.current(l), []);
  const numeroDeOnde = veioDe && veioDe !== selId ? paginas.findIndex((p) => p.id === veioDe) + 1 : 0;
  const caixaSel = ehSelecao && selPid ? caixaDe(cenas[selPid]?.elementos ?? [], selIds) : null;
  const areaTransf: AcoesArea = {
    escrever: caixaSel ? () => escreverNaCaixa(selPid, caixaSel.texto?.id ?? caixaSel.base.id) : null,
    virarTexto: letraSel.length ? () => void virarTexto() : null,
    lendo: lendoLetra,
    ia: () => { setPainel("ia"); setIaNaSelecao((n) => n + 1); },
    preencher: formasFechadas.length ? { atual: formasFechadas[0].preenche ?? "", guardadas: favoritos, mudar: preencherSelecao } : null,
    cor: corDaSelecao ? { atual: corDaSelecao.cor, guardadas: favoritos, mudar: recolorirSelecao } : null,
    guardar: () => void guardarSelecaoNaBiblioteca().then(() => recado(tm.selecao.guardado), (e) => recado(mensagem(e))),
    imagem: imagemSel ? {
      recortar: () => setEditImg({ modo: "recortar", ...imagemSel }),
      fundo: () => setEditImg({ modo: "fundo", ...imagemSel }),
      girar: () => void transformarImagem("girar"),
      espelhar: () => void transformarImagem("espelhar"),
      trocar: () => { alvoTroca.current = imagemSel; trocaRef.current?.click(); },
    } : null,
    ligar: () => setLigando(true), ligado: ligacaoSel?.nome ?? "",
    copiar: () => copiarPorBotao(false), recortar: () => copiarPorBotao(true), duplicar: duplicarSelecao, colar: () => void colarPorBotao(),
    acrescentar: () => setAcrescentar((a) => !a),
  };
  // Segurar o dedo na folha (quando o dedo não desenha): abre a barrinha de colar
  // (e de copiar, se houver algo selecionado) ali onde o dedo está.
  const [menuToque, setMenuToque] = useState<{ x: number; y: number } | null>(null);
  const dedoLivre = useRef(false);
  dedoLivre.current = soCanetaEfetivo;
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let espera: { t: ReturnType<typeof setTimeout>; id: number; x: number; y: number } | null = null;
    const parar = () => { if (espera) { clearTimeout(espera.t); espera = null; } };
    const desce = (e: PointerEvent) => {
      parar();
      if (e.pointerType !== "touch" || !dedoLivre.current) return;
      if ((e.target as HTMLElement | null)?.closest?.("button, input, select, textarea, [contenteditable='true'], .caderno-sel-acoes")) return;
      const x = e.clientX, y = e.clientY;
      espera = { id: e.pointerId, x, y, t: setTimeout(() => { espera = null; setMenuToque({ x, y }); }, 550) };
    };
    const move = (e: PointerEvent) => { if (espera && e.pointerId === espera.id && Math.hypot(e.clientX - espera.x, e.clientY - espera.y) > 10) parar(); };
    el.addEventListener("pointerdown", desce, true);
    el.addEventListener("pointermove", move, true);
    el.addEventListener("pointerup", parar, true);
    el.addEventListener("pointercancel", parar, true);
    el.addEventListener("scroll", parar, { passive: true });
    return () => {
      parar();
      el.removeEventListener("pointerdown", desce, true);
      el.removeEventListener("pointermove", move, true);
      el.removeEventListener("pointerup", parar, true);
      el.removeEventListener("pointercancel", parar, true);
      el.removeEventListener("scroll", parar);
    };
  }, [infinito, visaoPaginas]);
  useEffect(() => {
    if (!menuToque) return;
    const fechar = (e: PointerEvent) => { if (!(e.target as HTMLElement | null)?.closest?.(".caderno-menu-toque")) setMenuToque(null); };
    const id = setTimeout(() => window.addEventListener("pointerdown", fechar, true), 0);
    return () => { clearTimeout(id); window.removeEventListener("pointerdown", fechar, true); };
  }, [menuToque]);
  useEffect(() => {
    const fora = (e: Event) => !(e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable='true']");
    const copiar = (e: ClipboardEvent) => { if (fora(e)) copiaRef.current.copiar(e, false); };
    const recortar = (e: ClipboardEvent) => { if (fora(e)) copiaRef.current.copiar(e, true); };
    document.addEventListener("copy", copiar);
    document.addEventListener("cut", recortar);
    return () => { document.removeEventListener("copy", copiar); document.removeEventListener("cut", recortar); };
  }, []);

  // IA do caderno: o que vai junto do pedido e onde pôr a resposta.
  const obterContextoIa = async (alcance: Alcance, comImagem: boolean): Promise<ContextoIa> => {
    if (alcance === "caderno") {
      const texto = paginas.map((p, i) => { const v = textoDaCena(cenas[p.id]); return v ? `--- Página ${i + 1} ---\n${v}` : ""; }).filter(Boolean).join("\n\n");
      return { texto, imagens: [] };
    }
    if (alcance === "selecao" && selPid && selIds.length) {
      const els = (cenas[selPid]?.elementos ?? []).filter((e) => selIds.includes(e.id));
      const pg = paginas.find((p) => p.id === selPid);
      const png = comImagem || els.some((e) => e.tipo !== "texto") ? await pngDosElementos(els, imagemUrl) : null;
      return { texto: textoDosElementos(els), imagens: png ? [await sobrePapel(png, pg ? resolverCorFolha(folhaDe(pg).corPapel, "#ffffff") : "#ffffff")] : [] };
    }
    if (!sel) return { texto: "", imagens: [] };
    const texto = textoDaCena(cenas[sel.id]);
    if (!comImagem) return { texto, imagens: [] };
    const [medida] = await medirParaExportar([sel.id]);
    const { gerarPng } = await import("../exportar/imagem");
    return { texto, imagens: [await blobParaDataUrl(await gerarPng(medida, 1.25))] };
  };
  const temDesenhoNaPagina = !!sel && (cenas[sel.id]?.elementos ?? []).some((e) => e.tipo !== "texto");
  // Texto que passou do fim da folha: o resto vai para uma página de texto nova logo
  // depois, com a mesma folha. Se veio da IA (ou já está repartindo), continua sozinho.
  const [fluirAuto, setFluirAuto] = useState<Set<string>>(() => new Set());
  const fluirAutoRef = useRef(fluirAuto);
  fluirAutoRef.current = fluirAuto;
  const marcarFluir = (id: string) => setFluirAuto((s) => new Set(s).add(id));
  const continuarTexto = async (p: PaginaCaderno, resto: string) => {
    try {
      const auto = fluirAutoRef.current.has(p.id);
      const nova = await api.salvarPaginaCaderno({
        id: "", cadernoId: caderno.id, ordem: ordemPara("depois", p), tamanho: p.tamanho,
        papel: { ...semCapa(folhaDe(p)), texto: true } as Papel, titulo: "", marcado: false, criadoEm: 0,
      });
      await api.salvarCenaCaderno(nova.id, serializarCena({ ...cenaVazia(), documento: resto }));
      // Repartir continua sozinho na página nova (se ela também passar do fim).
      marcarFluir(nova.id);
      if (!auto) { setSelId(nova.id); rolarPara.current = nova.id; }
      await carregar();
      avisarMudanca();
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  const porEmPaginaNova = async (html: string, fotos: string[] = []) => {
    // No quadro infinito não há páginas: vai para o meio do que está à vista.
    if (infinito) { porNaPagina(html); return; }
    const base = sel ?? paginas[paginas.length - 1];
    try {
      const nova = await api.salvarPaginaCaderno({
        id: "", cadernoId: caderno.id, ordem: ordemPara("depois", base), tamanho: base && base.tamanho !== "infinito" ? base.tamanho : "a4",
        // Mesma cor de papel, mas sem pauta: texto digitado não cai em cima das linhas.
        papel: { ...semCapa(base ? folhaDe(base) : papelPadrao()), modelo: "liso", texto: true } as Papel, titulo: "", marcado: false, criadoEm: 0,
      });
      if (fotos.length) { await api.salvarPaginaCaderno({ ...nova, papel: { ...(nova.papel as object), fotos } }); marcarLida(nova.id); }
      await api.salvarCenaCaderno(nova.id, serializarCena({ ...cenaVazia(), documento: html }));
      marcarFluir(nova.id);
      setSelId(nova.id); rolarPara.current = nova.id;
      await carregar();
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  // Foto da lousa: a IA lê e o texto (ou as caixas) entra aqui, ou vira um documento ou quadro novo.
  const [, refazerFoto] = useReducer((n: number) => n + 1, 0);
  const foto = useFoto({
    onde: infinito ? "quadro" : "caderno",
    aoUsar: async (destino, leitura, fotos) => {
      if (destino === "foto") { for (const f of fotos) await inserirImagem(await (await fetch(f.url)).blob(), f.nome, 0.8); return; }
      if (destino !== "aqui") { const c = await criarDaFoto(destino, leitura, fotos, { cor: caderno.capa.tipo === "cor" ? caderno.capa.valor : "ceu", pastaId: caderno.pastaId }); avisarMudanca(); aoTrocar(c); return; }
      const guardadas = await guardarFotos(caderno.id, fotos), ids = guardadas.map((f) => f.anexoId);
      if (!infinito) { await porEmPaginaNova(textoDaFoto(leitura!.html, guardadas).html, ids); return; }
      const p = paginas[0];
      if (!p) return;
      // Ao lado do que já existe, para não cair por cima de nada.
      const tudo = tudoDoQuadro(), { elementos, limites: l } = caixasDaFoto(leitura!, guardadas, tudo ? { x: tudo.x + tudo.w + 160, y: Math.max(800, tudo.y) } : undefined);
      mudarCena(p.id, { elementos: [...(cenasRef.current[p.id]?.elementos ?? []), ...elementos] });
      await salvar({ ...p, papel: { ...(p.papel as object), fotos: [...fotosDe(p.papel), ...ids] } });
      marcarLida(p.id);
      if (l) irParaArea({ x: l.x - 80, y: l.y - 80, w: l.largura + 160, h: l.altura + 160 }, 1);
    },
  });
  // Mapa mental: numa página nova deitada (A4 de lado), lisa, com caixas e linhas presas.
  const desenharMapaMental = async (html: string) => {
    const mapa = lerMapa(html);
    if (!mapa) { recado(t.ia.semMapa); return; }
    const base = sel ?? paginas[paginas.length - 1];
    const larg = 1123, alt = 794;
    // No quadro infinito, o mapa entra no meio do que está à vista.
    if (infinito && sel) {
      const m = meioDaVista();
      const els = elementosDoMapa(mapa, larg, alt).map((e) => transladar(e, Math.max(20, m.x - larg / 2), Math.max(20, m.y - alt / 2)));
      mudarCena(sel.id, { elementos: ajustarConectores([...(cenas[sel.id]?.elementos ?? []), ...els], MEDIDA) });
      recado(t.ia.postoMapa);
      return;
    }
    try {
      const nova = await api.salvarPaginaCaderno({
        id: "", cadernoId: caderno.id, ordem: ordemPara("depois", base), tamanho: `custom:${larg}x${alt}`,
        papel: { ...semCapa(base ? folhaDe(base) : papelPadrao()), modelo: "liso", texto: false } as Papel, titulo: mapa.texto.slice(0, 60), marcado: false, criadoEm: 0,
      });
      await api.salvarCenaCaderno(nova.id, serializarCena({ ...cenaVazia(), elementos: ajustarConectores(elementosDoMapa(mapa, larg, alt), MEDIDA) }));
      // Ao criar, o banco não grava o título: grava depois.
      if (mapa.texto) await api.salvarPaginaCaderno({ ...nova, titulo: mapa.texto.slice(0, 60) });
      setSelId(nova.id); rolarPara.current = nova.id;
      await carregar();
      recado(t.ia.postoMapa);
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  // Biblioteca: guardar a seleção ou a página; pôr de volta.
  const tb = t.biblioteca;
  const dataCurta = () => new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  const guardarSelecaoNaBiblioteca = async () => {
    const els = (cenas[selPid]?.elementos ?? []).filter((e) => selIds.includes(e.id));
    const lim = limitesDe(els, MEDIDA.altura, MEDIDA.largura);
    if (!els.length || !lim) return;
    const pad = 8;
    const caixa = { x: lim.x - pad, y: lim.y - pad, largura: lim.largura + pad * 2, altura: lim.altura + pad * 2 };
    await guardarNaBiblioteca(tb.nomeSelecao(dataCurta()), "objetos", { cena: cenaParaGuardar(normalizarObjetos(els, caixa)), largura: Math.round(caixa.largura), altura: Math.round(caixa.altura) });
  };
  const guardarPaginaNaBiblioteca = async () => {
    if (!sel) return;
    const c = cenas[sel.id] ?? cenaVazia();
    await guardarNaBiblioteca(tb.nomePagina(sel.titulo || t.posicao(indiceSel + 1, paginas.length)), "pagina", { cena: cenaParaGuardar(c), tamanho: sel.tamanho, papel: sel.papel });
  };
  const previaDaBiblioteca = (i: ItemBiblioteca, d: DadosBiblioteca, c: Cena, larg: number) => {
    if (i.tipo !== "pagina") return <MiniaturaObjetos cena={c} largura={d.largura ?? 300} altura={d.altura ?? 300} caixa={{ largura: larg, altura: Math.min(larg, 150) }} />;
    return <MiniaturaPagina pagina={{ id: i.id, cadernoId: caderno.id, ordem: 0, tamanho: d.tamanho || "a4", papel: d.papel, titulo: "", marcado: false, criadoEm: 0 }} cena={c} imagemUrl={imagemUrl} largura={larg} />;
  };
  const usarDaBiblioteca = async (item: ItemBiblioteca, d: DadosBiblioteca) => {
    if (item.tipo === "trecho") { if (d.html) porNaPagina(d.html); return; }
    const c = d.cena ? lerCena(d.cena) : null;
    if (!c) return;
    if (item.tipo === "objetos" || (infinito && sel)) {
      if (!sel) return;
      const med = medidaDe(sel.tamanho);
      // No quadro infinito (objetos ou página da biblioteca), entra no meio do que está à vista.
      const meio = infinito ? meioDaVista() : null;
      const tamItem = item.tipo === "pagina" && d.tamanho ? medidaDe(d.tamanho) : { largura: d.largura ?? 600, altura: d.altura ?? 400 };
      const dx = meio ? Math.max(20, Math.round(meio.x - tamItem.largura / 2)) : Math.max(20, Math.round((med.largura - (d.largura ?? 0)) / 2));
      const novos = copiarElementos(c.elementos, dx, meio ? Math.max(20, Math.round(meio.y - tamItem.altura / 2)) : 60);
      mudarCena(sel.id, { elementos: ajustarConectores([...(cenas[sel.id]?.elementos ?? []), ...novos], MEDIDA) });
      // Já fica selecionado, para mover para o lugar certo.
      setFerramenta("selecao"); setSelPid(sel.id); setSelIds(novos.map((e) => e.id));
      return;
    }
    const base = sel ?? paginas[paginas.length - 1];
    try {
      const nova = await api.salvarPaginaCaderno({ id: "", cadernoId: caderno.id, ordem: ordemPara("depois", base), tamanho: d.tamanho || "a4", papel: d.papel ?? papelPadrao(), titulo: "", marcado: false, criadoEm: 0 });
      await api.salvarCenaCaderno(nova.id, serializarCena({ ...c, elementos: copiarElementos(c.elementos, 0, 0) }));
      setSelId(nova.id); rolarPara.current = nova.id;
      await carregar();
    } catch (e) {
      setErro(mensagem(e));
    }
  };
  // Corretor da escrita à mão: as palavras erradas ficam sublinhadas na página.
  const [correcao, setCorrecao] = useState<{ pid: string; marcas: MarcaEscrita[] } | null>(null);
  const conferirEscrita = async (sensivel: boolean) => {
    if (!sel) return;
    const palavras = palavrasDaPagina(cenas[sel.id]?.elementos ?? []);
    if (!palavras.length) { recado(t.correcao.semEscrita); return; }
    if (palavras.length > 400) { recado(t.correcao.demais); return; }
    const [medida] = await medirParaExportar([sel.id]);
    const { gerarPng } = await import("../exportar/imagem");
    const esc = 1.5;
    const imagem = await imagemComCaixas(await gerarPng(medida, esc), palavras, esc);
    const r = await api.conferirEscritaIa(imagem, palavras.length, sensivel, await lerMinhaLetra());
    const marcas = r.flatMap((c) => { const p = palavras[c.n - 1]; return p ? [{ ...p, lido: c.lido, sugestoes: c.sugestoes }] : []; });
    setCorrecao({ pid: sel.id, marcas });
    recado(marcas.length ? t.correcao.achou(marcas.length) : t.correcao.nada);
  };
  const corrigirPalavra = async (m: MarcaEscrita, palavra: string) => {
    if (!correcao) return;
    const pid = correcao.pid;
    // Com a letra da pessoa ensinada (todas as letras da palavra), a palavra sai na letra dela.
    const alfa = await lerAlfabeto().catch(() => ({}));
    const cenas = cenasRef.current; // depois da espera, a cena de agora (não perde traço feito nesse meio-tempo)
    if (podeEscrever(palavra, alfa)) {
      const originais = (cenas[pid]?.elementos ?? []).filter((e): e is Traco => m.ids.includes(e.id) && e.tipo === "traco");
      const espessura = originais.length ? originais.reduce((s, e) => s + e.espessura, 0) / originais.length : 2;
      const ferramenta = originais[0]?.ferramenta ?? "caneta";
      const { letras, acentos } = comporSeparado(palavra, alfa);
      const novos: Traco[] = encaixar([...letras, ...acentos], { x: m.x, y: m.y, h: m.h }, letras).map((pts) => ({
        tipo: "traco", id: crypto.randomUUID(), ferramenta, cor: m.cor, espessura, pontos: pts.map((p) => ({ x: p.x, y: p.y, p: p.p })),
      }));
      if (novos.length) {
        mudarCena(pid, { elementos: [...(cenas[pid]?.elementos ?? []).filter((e) => !m.ids.includes(e.id)), ...novos] });
        setCorrecao((c) => (c ? { ...c, marcas: c.marcas.filter((x) => x.n !== m.n) } : c));
        return;
      }
    }
    // A letra cursiva (Caveat) tem o "miolo" baixo: um tamanho um pouco maior que a altura da palavra escrita.
    const tamanho = Math.max(14, Math.round(m.h * 1.35));
    const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const novo: Texto = { tipo: "texto", id: crypto.randomUUID(), x: Math.round(m.x), y: Math.round(m.y - tamanho * 0.25), largura: Math.round(Math.max(m.w + 24, palavra.length * tamanho * 0.45)), texto: `<p>${esc(palavra)}</p>`, cor: m.cor, tamanho, fonte: "cursiva" };
    mudarCena(pid, { elementos: [...(cenas[pid]?.elementos ?? []).filter((e) => !m.ids.includes(e.id)), novo] });
    setCorrecao((c) => (c ? { ...c, marcas: c.marcas.filter((x) => x.n !== m.n) } : c));
  };
  // As marcas só valem enquanto os traços da palavra continuam na página.
  const marcasVivas = correcao ? correcao.marcas.filter((m) => { const ids = new Set((cenas[correcao.pid]?.elementos ?? []).map((e) => e.id)); return m.ids.every((id) => ids.has(id)); }) : [];

  /** No quadro infinito: o ponto do quadro no meio do que está à vista. */
  const meioDaVista = (): { x: number; y: number } => {
    const el = area.current, p = paginas[0];
    const bloco = p ? el?.querySelector<HTMLElement>(`#pg-${p.id}`) : null;
    if (!el || !bloco) return { x: 400, y: 300 };
    return { x: (el.scrollLeft + el.clientWidth / 2 - bloco.offsetLeft) / zoom, y: (el.scrollTop + el.clientHeight / 2 - bloco.offsetTop) / zoom };
  };
  const porNaPagina = (html: string): string | null => {
    if (!sel) return null;
    const med = medidaDe(sel.tamanho);
    const meio = infinito ? meioDaVista() : null;
    const novo: Texto = meio
      ? { tipo: "texto", id: crypto.randomUUID(), x: Math.max(20, meio.x - 300), y: Math.max(20, meio.y - 120), largura: 600, texto: html, cor: "#1f2937", tamanho: tamTexto }
      : { tipo: "texto", id: crypto.randomUUID(), x: 60, y: 60, largura: Math.max(240, med.largura - 120), texto: html, cor: "#1f2937", tamanho: tamTexto };
    mudarCena(sel.id, { elementos: [...(cenas[sel.id]?.elementos ?? []), novo] });
    return novo.id;
  };
  /** Texto que veio de fora (outro app, o iPhone): vira uma caixa de texto, já selecionada. */
  const colarTexto = (texto: string) => {
    if (!sel || !texto.trim()) return;
    const id = porNaPagina(textoParaHtml(texto));
    if (!id) return;
    setFerramenta("selecao"); setSelPid(sel.id); setSelIds([id]);
  };
  /** Texto com formatação (de outro app), já limpo: vira uma caixa de texto selecionada. */
  const colarHtml = (html: string) => {
    if (!sel || !html) return;
    const id = porNaPagina(html);
    if (!id) return;
    setFerramenta("selecao"); setSelPid(sel.id); setSelIds([id]);
  };

  // IA com liberdade total (decisão de Dan, 04/11/2026): a IA muda o caderno direto.
  // Antes, o Órbita guarda uma cópia do que ela vai mexer (gravada junto com o caderno);
  // "Desfazer tudo o que a IA fez" volta ao que era.
  const chaveReversao = `caderno.ia.desfazer.${caderno.id}`;
  const [reversoes, setReversoes] = useState<ReversaoIa<PaginaCaderno>[]>([]);
  const [confirmarDesfazer, setConfirmarDesfazer] = useState(false);
  useEffect(() => { api.lerValor(chaveReversao).then((v) => setReversoes(lerReversoes<PaginaCaderno>(v)), () => {}); }, [chaveReversao]);
  const guardarReversoes = (lista: ReversaoIa<PaginaCaderno>[]) => {
    setReversoes(lista);
    // Cabe no valor guardado (até 2 MB): as mais antigas saem primeiro.
    let l = lista.slice(0, 5);
    while (l.length > 1 && JSON.stringify(l).length > 1_800_000) l = l.slice(0, -1);
    if (JSON.stringify(l).length > 1_800_000) l = [];
    void (l.length ? api.gravarValor(chaveReversao, l) : api.apagarValor(chaveReversao)).catch(() => {});
  };
  /** A cena da página, carregando do banco se ainda não veio. */
  const cenaCarregada = async (pid: string): Promise<Cena> => {
    const c = cenasRef.current[pid];
    if (c) return c;
    const lida = lerCena(await api.carregarCenaCaderno(pid));
    carregadas.current.add(pid);
    lidas.current.add(pid);
    cenasRef.current = { ...cenasRef.current, [pid]: lida };
    setCenas((m) => ({ ...m, [pid]: lida }));
    setHistoria((h) => ({ ...h, [pid]: { pilha: [lida], vez: [0], i: 0 } }));
    return lida;
  };
  /** Troca a cena inteira (com o texto da página) e grava já. */
  const trocarCena = async (pid: string, nova: Cena) => {
    cenasRef.current = { ...cenasRef.current, [pid]: nova };
    setCenas((m) => ({ ...m, [pid]: nova }));
    registrarCena(pid, nova);
    clearTimeout(timers.current[pid]);
    porGravar.current.delete(pid);
    await api.salvarCenaCaderno(pid, serializarCena(nova));
  };
  const criarPaginaDaIa = async (m: Extract<Mudanca, { op: "nova_pagina" | "mapa" }>, base: PaginaCaderno | undefined, ordem: number): Promise<string> => {
    const folha = semCapa(base ? folhaDe(base) : papelPadrao());
    const mm = m.op === "mapa" ? lerMapa(m.html) : null;
    if (mm) {
      const larg = 1123, alt = 794;
      const nova = await api.salvarPaginaCaderno({ id: "", cadernoId: caderno.id, ordem, tamanho: `custom:${larg}x${alt}`, papel: { ...folha, modelo: "liso", texto: false } as Papel, titulo: "", marcado: false, criadoEm: 0 });
      await api.salvarCenaCaderno(nova.id, serializarCena({ ...cenaVazia(), elementos: ajustarConectores(elementosDoMapa(mm, larg, alt), MEDIDA) }));
      await api.salvarPaginaCaderno({ ...nova, titulo: (m.titulo || mm.texto).slice(0, 60) });
      return nova.id;
    }
    const nova = await api.salvarPaginaCaderno({ id: "", cadernoId: caderno.id, ordem, tamanho: base && base.tamanho !== "infinito" ? base.tamanho : "a4", papel: { ...folha, texto: true } as Papel, titulo: "", marcado: false, criadoEm: 0 });
    await api.salvarCenaCaderno(nova.id, serializarCena({ ...cenaVazia(), documento: m.html }));
    marcarFluir(nova.id);
    if (m.titulo) await api.salvarPaginaCaderno({ ...nova, titulo: m.titulo });
    return nova.id;
  };
  const meusEstilosAgora = useMeusEstilos();
  // Fontes do caderno (aba Fontes): a aba IA pode usar os trechos que importam.
  const [temFontes, setTemFontes] = useState(false);
  useEffect(() => { void lerFontes(caderno.id).then((l) => setTemFontes(l.some((f) => f.ligada && !f.semTexto))); }, [caderno.id, painel]);
  const trechosDasFontes = async (pedido: string): Promise<string> => {
    const lista = await lerFontes(caderno.id);
    const usaveis = lista.map((f) => f.ligada && !f.semTexto);
    if (!usaveis.some(Boolean)) return "";
    const listas = await Promise.all(lista.map((f, i) => (usaveis[i] ? lerTrechos(f) : Promise.resolve([]))));
    let achados = buscar(listas, pedido, 10, 5);
    if (!achados.length) achados = amostrar(listas, 30_000);
    return montarTrechos(achados, lista.map((f) => f.nome), 40_000);
  };
  const agirComIa = async (pedido: string, alcance: Alcance, imagens: string[], sensivel: boolean, usarFontes = false) => {
    const soSelecao = alcance === "selecao" && selPid && selIds.length ? new Set(selIds) : null;
    const atual = (soSelecao && paginas.find((p) => p.id === selPid)) || sel || paginas[0];
    if (!atual) return { resposta: "", feitas: 0 };
    const todas = alcance === "caderno";
    for (const p of todas ? paginas : [atual]) await cenaCarregada(p.id);
    const lista: PaginaParaIa[] = paginas.map((p) => ({ id: p.id, titulo: p.titulo, texto: ehPaginaTexto(p), modelo: folhaDe(p).modelo, ...medidaDe(p.tamanho), marcada: p.marcado }));
    // Só a seleção: a IA nem fica sabendo do resto da página, então não tem como mexer nele.
    const vistas = soSelecao ? { ...cenasRef.current, [atual.id]: { elementos: (cenasRef.current[atual.id]?.elementos ?? []).filter((e) => soSelecao.has(e.id)) } } : cenasRef.current;
    const { descricao, mapa } = descreverCaderno(lista, vistas, atual.id, todas, meusEstilosAgora, caderno.nome);
    const plano = await api.iaCadernoAgir(soSelecao ? `${pedido}\n\n${t.ia.soSelecao}` : pedido, descricao, imagens, sensivel, usarFontes ? await trechosDasFontes(pedido) : "");
    const mudancas = lerMudancas(plano.mudancas, paginas.length, mapa);
    if (!mudancas.length) return { resposta: plano.resposta, feitas: 0 };
    // Toda página que a IA vai mexer precisa estar carregada (senão a cópia sairia vazia).
    for (const n of new Set(mudancas.flatMap((m) => ("pagina" in m ? [m.pagina] : [])))) await cenaCarregada(paginas[n - 1].id);
    const { cenas: novas, viraTexto } = aplicarNasCenas(mudancas, lista, cenasRef.current, mapa, undefined, tamTexto);
    const arranjo = arranjoDasPaginas(paginas, mudancas);
    const apagadas = new Set(arranjo.apagadas);
    // O que muda em cada página (título, marcador, folha, lugar).
    const meta = new Map<string, PaginaCaderno>();
    const mexer = (pg: PaginaCaderno) => { const at = meta.get(pg.id) ?? { ...pg }; meta.set(pg.id, at); return at; };
    for (const m of mudancas) {
      const pg = "pagina" in m ? paginas[m.pagina - 1] : undefined;
      if (!pg) continue;
      if (m.op === "titulo_pagina") mexer(pg).titulo = m.titulo;
      else if (m.op === "marcar_pagina") mexer(pg).marcado = m.marcada;
      else if (m.op === "folha" && folhaDe(pg).modelo !== "proprio") { const at = mexer(pg); at.papel = { ...folhaDe(at), ...(m.modelo ? { modelo: m.modelo as ModeloPapel } : {}), ...(m.corPapel ? { corPapel: m.corPapel } : {}), ...(m.corLinha ? { corLinha: m.corLinha } : {}) } as Papel; }
    }
    for (const pid of viraTexto) { const pg = paginas.find((p) => p.id === pid); if (pg) { const at = mexer(pg); at.papel = { ...folhaDe(at), texto: true } as Papel; } }
    for (const [id, ordem] of arranjo.ordens) { const pg = paginas.find((p) => p.id === id); if (pg) mexer(pg).ordem = ordem; }
    // A cópia de antes.
    const rev: ReversaoIa<PaginaCaderno> = { resumo: pedido.trim().slice(0, 80), quando: Date.now(), paginas: [], cenas: {}, depois: {}, criadas: [], apagadas: [...apagadas] };
    for (const id of new Set([...meta.keys(), ...apagadas])) { const pg = paginas.find((p) => p.id === id); if (pg) rev.paginas.push({ ...pg }); }
    for (const pid of new Set([...Object.keys(novas), ...apagadas])) rev.cenas[pid] = serializarCena(cenasRef.current[pid] ?? cenaVazia());
    let primeiraNova = "";
    try {
      for (const [pid, nova] of Object.entries(novas)) {
        if (apagadas.has(pid)) continue;
        await trocarCena(pid, nova);
        rev.depois[pid] = marcaDaCena(nova);
      }
      for (const pg of meta.values()) if (!apagadas.has(pg.id)) await api.salvarPaginaCaderno(pg);
      for (const id of apagadas) await api.excluirPaginaCaderno(id);
      for (const [i, ordem] of [...arranjo.novas].sort((a, b) => a[0] - b[0])) {
        const m = mudancas[i] as Extract<Mudanca, { op: "nova_pagina" | "mapa" }>;
        const id = await criarPaginaDaIa(m, m.depois > 0 ? paginas[m.depois - 1] : atual, ordem);
        rev.criadas.push(id);
        primeiraNova ||= id;
      }
    } finally {
      guardarReversoes([rev, ...reversoes]);
      if (primeiraNova) { setSelId(primeiraNova); rolarPara.current = primeiraNova; }
      await carregar();
      avisarMudanca();
    }
    return { resposta: plano.resposta, feitas: mudancas.length };
  };
  /** A pessoa mexeu depois da IA nalguma página que ela mudou? */
  const mexeuDepoisDaIa = (r: ReversaoIa<PaginaCaderno>) =>
    Object.entries(r.depois).some(([pid, marca]) => { const c = cenasRef.current[pid]; return !!c && marcaDaCena(c) !== marca; });
  const desfazerIa = async () => {
    const [r, ...resto] = reversoes;
    if (!r) return;
    const trocas = new Map<string, string>();
    try {
      for (const id of r.criadas) await api.excluirPaginaCaderno(id).catch(() => {});
      for (const orig of r.paginas) {
        if (r.apagadas.includes(orig.id)) {
          // Volta a página apagada (com outro id), no mesmo lugar e com tudo o que tinha.
          const nova = await api.salvarPaginaCaderno({ ...orig, id: "", criadoEm: 0 });
          await api.salvarPaginaCaderno({ ...nova, titulo: orig.titulo, marcado: orig.marcado, papel: orig.papel, ordem: orig.ordem });
          const c = r.cenas[orig.id];
          if (c) await api.salvarCenaCaderno(nova.id, c);
          trocas.set(orig.id, nova.id);
        } else if (paginas.some((p) => p.id === orig.id)) {
          await api.salvarPaginaCaderno(orig);
        }
      }
      for (const [pid, txt] of Object.entries(r.cenas)) {
        if (r.apagadas.includes(pid) || !paginas.some((p) => p.id === pid)) continue;
        await trocarCena(pid, lerCena(txt));
      }
      guardarReversoes(resto.map((x) => trocarIdsDaReversao(x, trocas)));
      recado(t.ia.desfeito);
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      await carregar();
      avisarMudanca();
    }
  };
  const pedirDesfazerIa = () => {
    const r = reversoes[0];
    if (!r) return;
    if (mexeuDepoisDaIa(r)) setConfirmarDesfazer(true);
    else void desfazerIa();
  };

  const te = t.enviar;
  const exportarCaderno = async (id: string): Promise<ArquivoPronto | null> => {
    const alvo = id === "cadernoPdf" ? paginas : sel ? [sel] : [];
    if (!alvo.length) return null;
    // Tudo carregado? (cenas e imagens de cada página)
    const faltaImagem = alvo.some((p) => (cenas[p.id]?.elementos ?? []).some((e) => e.tipo === "imagem" && !imagemUrl(e.anexoId))
      || (folhaDe(p).modelo === "proprio" && !!folhaDe(p).anexoId && !imagemUrl(folhaDe(p).anexoId)));
    if (alvo.some((p) => !cenas[p.id]) || faltaImagem) { recado(te.carregando); return null; }
    if (id === "cadernoPdf" && !infinito) {
      // De poucas em poucas páginas: medir tudo de uma vez parava a tela nos cadernos grandes.
      const aosPoucos = async function* () { for (let i = 0; i < alvo.length; i += 4) yield* await medirParaExportar(alvo.slice(i, i + 4).map((p) => p.id)); };
      const { gerarPdf } = await import("../exportar/pdf");
      let avisei = Date.now();
      const r = await gerarPdf(aosPoucos(), { titulo: caderno.nome }, (n) => { if (n < alvo.length && Date.now() - avisei > 2500) { avisei = Date.now(); recado(te.andando(n, alvo.length)); } });
      return { nome: nomeDeArquivo(caderno.nome, "pdf"), tipo: "application/pdf", dados: r.bytes, filtro: { nome: "PDF", extensao: "pdf" }, aviso: r.aproximadas.length ? te.aproximadas(r.aproximadas.join(", ")) : undefined };
    }
    let medidas = await medirParaExportar(alvo.map((p) => p.id));
    // Quadro infinito: só a área com conteúdo (com folga), não o quadro inteiro.
    if (infinito && alvo[0]) {
      const { recortarPagina } = await import("../exportar/medir");
      medidas = [recortarPagina(medidas[0], areaParaExportar(contornoDoQuadro(alvo[0].id)?.caixa ?? null, medidaDe(alvo[0].tamanho)))];
    }
    const sufixo = infinito ? "" : ` - ${t.posicao(indiceSel + 1, paginas.length)}`;
    if (id === "paginaPng") {
      const { gerarPng } = await import("../exportar/imagem");
      const png = await gerarPng(medidas[0], infinito ? escalaDaImagem(medidas[0].largura, medidas[0].altura) : 2);
      return { nome: nomeDeArquivo(`${caderno.nome}${sufixo}`, "png"), tipo: "image/png", dados: png, filtro: { nome: "PNG", extensao: "png" } };
    }
    const { gerarPdf } = await import("../exportar/pdf");
    const r = await gerarPdf(medidas, { titulo: caderno.nome });
    return {
      nome: nomeDeArquivo(`${caderno.nome}${sufixo}`, "pdf"), tipo: "application/pdf", dados: r.bytes, filtro: { nome: "PDF", extensao: "pdf" },
      aviso: r.aproximadas.length ? te.aproximadas(r.aproximadas.join(", ")) : undefined,
    };
  };

  const envio = useEnviar(infinito
    ? { opcoes: [{ id: "paginaPdf", nome: te.quadroPdf }, { id: "paginaPng", nome: te.quadroPng }], aoEscolher: exportarCaderno, google: { pdf: "paginaPdf" } }
    : { opcoes: [{ id: "cadernoPdf", nome: te.cadernoPdf }, { id: "paginaPdf", nome: te.paginaPdf }, { id: "paginaPng", nome: te.paginaPng }], aoEscolher: exportarCaderno, google: { pdf: "cadernoPdf" } });
  // Fitas de estudo deste caderno (as desenhadas e as do texto digitado).
  const idsFitas = Object.values(cenas).flatMap((c) => c.elementos.filter(ehFita).map((e) => e.id));
  const temFitas = idsFitas.length > 0 || Object.values(cenas).some((c) => c.documento?.includes("data-coberto"));
  // Gravar a aula, ligada ao que se escreve.
  const aula = useAula(caderno, { quadro: infinito, porHtml: (html) => void porEmPaginaNova(html) });
  const ouvirNaFolha = useDoTocador((e) => e?.cadernoId === caderno.id && e.toque);
  // A tela inteira é da cor do papel deste caderno, quando a letra do app continua fácil de ler sobre ela.
  const telaRef = useRef<HTMLDivElement>(null);
  const folhaBase = modeloDeFolha(paginas[0], paginas);
  const corDoPapel = folhaBase ? resolverCorFolha(folhaDe(folhaBase).corPapel, "#ffffff") : "";
  useCorDoPapel(telaRef, corDoPapel);

  return (
    <div ref={telaRef} className={`caderno-tela lado-${lado}${apresentando ? " apresentando" : ""}${telaLimpa ? " so-folha" : ""}`} style={temaCaderno.estilo}>
      {exportando && (
        <div ref={caixaExportar} className="caderno-exportar" aria-hidden="true">
          {exportando.ids.map((id) => {
            const p = paginas.find((x) => x.id === id);
            return p ? <MiniaturaPagina key={id} pagina={p} cena={cenas[id]} imagemUrl={imagemUrl} largura={medidaDe(p.tamanho).largura} sempre /> : null;
          })}
        </div>
      )}
      {!telaLimpa && (
        <div className="cad-alto">
          <BotaoCad desenho="voltar" nome={t.voltarEstante} className="cad-voltar" aoTocar={aoFechar} />
          <AbasCadernos abas={abas} atual={caderno} aoTrocar={aoTrocar} aoFecharAba={aoFecharAba} />
          {numeroDeOnde > 0 && <button type="button" className="cad-onde voltar" onClick={() => { const de = veioDe; setVeioDe(""); irPara(de); }}>{t.ligacao.voltar(numeroDeOnde)}</button>}
          {zoom !== 1 && !infinito && <button type="button" className="cad-onde" onClick={voltarZoom} aria-label={t.zoom.voltar(Math.round(zoom * 100))}>{tm.zoom(Math.round(zoom * 100))}</button>}
          {infinito && quadro && (
            <button type="button" className="cad-onde" aria-haspopup="dialog" aria-expanded={balao?.qual === "lugares"} onClick={(e) => abrirBalao("lugares", e)}>
              {lugarAqui ? <><span className="so-largo">{tm.lugares.antes}</span><b>{lugarAqui === "tudo" ? tm.lugares.tudo : lugarAqui.nome}</b></> : <b>{tm.lugares.nenhum}</b>}
            </button>
          )}
          {!infinito && paginas.length > 0 && (
            <button type="button" className="cad-onde" aria-haspopup="dialog" aria-expanded={balao?.qual === "paginas"} aria-label={tm.pagina(indiceSel + 1, paginas.length)} onClick={(e) => abrirBalao("paginas", e)}>
              {sel?.marcado && <Nanquim desenho="marcador" className="cad-ic marca" />}<span className="so-largo">{tm.paginaAntes}</span><b>{indiceSel + 1}</b>{tm.paginaDepois(paginas.length)}
            </button>
          )}
          <BotaoCad desenho="pontos" nome={tm.menu} balao aberto={balao?.qual === "menu"} aoTocar={(e) => abrirBalao("menu", e)} />
          <BotaoCad desenho="cheia" nome={tm.cheia} className="so-largo" aoTocar={() => { fecharBalao(); setTelaLimpa(true); }} />
        </div>
      )}

      {aula.faixa}
      {erro && <div className="leitor-aviso"><Aviso>{erro}</Aviso></div>}
      {importando && <div className="leitor-aviso" role="status"><Aviso tipo="info">{importando}</Aviso></div>}
      {menuToque && (
        <div className="caderno-sel-acoes caderno-menu-toque" role="toolbar" aria-label={t.selecao.acoes}
          style={{ position: "fixed", left: Math.min(Math.max(menuToque.x, 140), window.innerWidth - 140), top: Math.max(8, menuToque.y - 64) }}>
          {ehSelecao && selIds.length > 0 && (
            <>
              <button type="button" className="botao-texto-pequeno" onClick={() => { setMenuToque(null); areaTransf.copiar(); }}>{t.selecao.copiar}</button>
              <button type="button" className="botao-texto-pequeno" onClick={() => { setMenuToque(null); areaTransf.recortar(); }}>{t.selecao.recortar}</button>
              <button type="button" className="botao-texto-pequeno" onClick={() => { setMenuToque(null); areaTransf.duplicar(); }}>{t.selecao.duplicar}</button>
            </>
          )}
          <button type="button" className="botao-texto-pequeno" onClick={() => { setMenuToque(null); areaTransf.colar(); }}>{t.selecao.colar}</button>
        </div>
      )}
      <Confirmar titulo={t.ia.desfazerTitulo} texto={t.ia.desfazerDepois} confirmar={t.ia.desfazerMesmo} aberta={confirmarDesfazer}
        aoCancelar={() => setConfirmarDesfazer(false)} aoConfirmar={() => { setConfirmarDesfazer(false); void desfazerIa(); }} />

      <div className={`caderno-miolo pos-${lado}`}>
      {aula.telas}
      <div className={painel ? `caderno-area com-painel painel-${ladoPainel}` : "caderno-area"}>
        {painel && (
          <PainelLateral aba={painel} aoAba={setPainel} aoFechar={() => setPainel(null)} paginas={paginas} atualId={selId}
            miniatura={(p, largura) => <MiniaturaPagina pagina={p} cena={cenas[p.id]} imagemUrl={imagemUrl} largura={largura} />}
            aoIr={(id) => { setVisaoPaginas(false); requestAnimationFrame(() => irPara(id)); }}
            aoMoverPara={(id, i) => void moverPaginaPara(id, i)}
            aoAdicionar={() => setAdicionando(true)} aoVerGrade={() => setVisaoPaginas(true)}
            ia={<PainelIa cadernoId={caderno.id} selecionados={ehSelecao ? selIds.length : 0} focoSelecao={iaNaSelecao} obterContexto={obterContextoIa} temDesenho={temDesenhoNaPagina} aoPorNaPagina={porNaPagina}
              aoPorEmPaginaNova={(html) => void porEmPaginaNova(html)} aoCriarImagem={() => setIaAberta(true)} aoMapaMental={(html) => void desenharMapaMental(html)}
              aoConferirEscrita={conferirEscrita} marcasAtivas={marcasVivas.length} aoTirarMarcas={() => setCorrecao(null)}
              aoAgir={infinito ? undefined : agirComIa} quadro={infinito} temFontes={temFontes} desfazer={reversoes[0] ? { resumo: reversoes[0].resumo, quando: reversoes[0].quando } : null} aoDesfazer={pedirDesfazerIa} />}
            fontes={<PainelFontes cadernoId={caderno.id} aoPorEmPaginaNova={(html) => void porEmPaginaNova(html)} aoMapaMental={(html) => void desenharMapaMental(html)} />}
            biblioteca={<PainelBiblioteca podeGuardarSelecao={!!selPid && selIds.length > 0} aoGuardarSelecao={guardarSelecaoNaBiblioteca} aoGuardarPagina={guardarPaginaNaBiblioteca}
              aoUsar={(i, d) => void usarDaBiblioteca(i, d)}
              previa={(i, d, c) => previaDaBiblioteca(i, d, c, i.tipo === "pagina" ? 120 : 200)} />} />
        )}
        {visaoPaginas && !infinito && (
          <VisaoPaginas paginas={paginas} cenas={cenas} imagemUrl={imagemUrl} atualId={selId}
            aoIr={(id) => { setVisaoPaginas(false); requestAnimationFrame(() => irPara(id)); }}
            aoFechar={() => setVisaoPaginas(false)}
            aoSalvar={(pg) => void salvar(pg)} aoApagar={(id) => void apagar(id)} aoDuplicar={(id) => void duplicar(id)}
            aoMover={(id, para) => void moverPagina(id, para)} aoMoverPara={(id, i) => void moverPaginaPara(id, i)} aoAdicionar={() => setAdicionando(true)} />
        )}
        <div className="caderno-palco" hidden={visaoPaginas && !infinito}>
        <div className={`caderno-rolagem${folhaSolta ? " solta" : ""}${lateral && !infinito ? " lateral" : ""}${travada ? " travada" : ""}${modoPagina && !infinito ? " modo-pagina" : ""}${maoFixa || maoEspaco ? " com-mao" : ""}${arrastandoMao ? " arrastando-mao" : ""}`} ref={area} onScroll={aoRolar} hidden={visaoPaginas && !infinito}>
          {(
            <>
              {paginas.map((p, i) => (
                <PaginaView key={p.id} aoSeguir={aoSeguir} id={`pg-${p.id}`} pagina={p} numero={i + 1} selecionada={p.id === selId}
                  sobre={correcao?.pid === p.id && marcasVivas.length ? (esc) => (
                    <CamadaCorrecao marcas={marcasVivas} escala={esc} largura={medidaDe(p.tamanho).largura} altura={medidaDe(p.tamanho).altura}
                      aoEscolher={(m, palavra) => void corrigirPalavra(m, palavra)} aoIgnorar={(m) => setCorrecao((c) => (c ? { ...c, marcas: c.marcas.filter((x) => x.n !== m.n) } : c))}
                      aoLembrar={(m) => {
                        setCorrecao((c) => (c ? { ...c, marcas: c.marcas.filter((x) => x.n !== m.n && x.lido.toLocaleLowerCase("pt-BR") !== m.lido.toLocaleLowerCase("pt-BR")) } : c));
                        void ensinarPalavra(m.lido).then(() => recado(t.correcao.lembrada(m.lido)), (e) => setErro(mensagem(e)));
                      }} />
                  ) : ouvirNaFolha ? (esc) => <CamadaOuvir elementos={cenas[p.id]?.elementos ?? []} escala={esc} aoNada={recado} /> : undefined}
                  cena={cenas[p.id] ?? CENA_VAZIA} ferramenta={ferramenta} cor={cor} ajuste={ajustes[fTraco]} modeloPincel={modeloPincel}
                  forma={ajusteForma} editandoTexto={editandoTexto} selecionados={p.id === selPid ? selIds : vazio} imagemUrl={imagemUrl}
                  soCaneta={soCanetaEfetivo} multiToque={multiToque} aoCaneta={marcarCaneta} opcoes={opcoes}
                  larguraTela={larguraNaTela(p)} bloco={blocoNaTela} acrescentar={acrescentar}
                  negritoTexto={negritoTexto} slotTexto={slotTexto} aoTamTexto={mudarTamTexto}
                  regua={p.id === selId ? regua : null} unidadeRegua={unidadeRegua} aoMudarRegua={setRegua} aoUnidadeRegua={mudarUnidadeRegua}
                  aoSelecionar={() => setSelId(p.id)}
                  aoDocumento={(html) => atualizarDocumento(p.id, html)}
                  aoContinuarTexto={(resto) => void continuarTexto(p, resto)} fluir={fluirAuto.has(p.id)}
                  aoDesenhar={(tr) => aoDesenhar(p.id, tr)}
                  aoNovaForma={(fm) => aoNovaForma(p.id, fm)}
                  aoApagarParcial={(x, y, raio) => apagarParcial(p.id, x, y, raio)}
                  aoApagarFim={() => apagarParcialFim(p.id)}
                  aoSelecionarLaco={(ids) => selecionarLaco(p.id, ids)}
                  aoMoverSelecao={(ids, dx, dy) => moverSelecao(p.id, ids, dx, dy)}
                  aoEscalarSelecao={(ids, ax, ay, fa) => escalarSelecao(p.id, ids, ax, ay, fa)}
                  aoRotacionarSelecao={(ids, ax, ay, g) => rotacionarSelecao(p.id, ids, ax, ay, g)}
                  aoOrdenarSelecao={(frente) => ordenarSelecao(p.id, selIds, frente)}
                  aoNivelSelecao={(frente) => nivelSelecao(p.id, selIds, frente)}
                  aoAgrupar={agruparSelecao} aoDesagrupar={desagruparSelecao}
                  aoFimSelecao={() => fimGestoSelecao(p.id)}
                  aoApagarSelecao={apagarSelecao} areaTransf={areaTransf}
                  aoEditarTexto={(id) => escreverNaCaixa(p.id, id)}
                  ligar={infinito ? { nova: (ids, lado, ponto) => caixaAoLado(p.id, ids, lado, ponto), com: (ids, alvo) => ligarSelecao(p.id, ids, alvo) } : undefined}
                  aoNovoTexto={(x, y, largura) => aoNovoTexto(p.id, x, y, ferramenta === "nota", largura)}
                  aoPatchTexto={(id, patch) => atualizarTexto(p.id, id, patch)}
                  aoMoverTexto={(id, x, y) => atualizarTexto(p.id, id, { x, y })}
                  aoMoverFimTexto={() => aoMoverFimTexto(p.id)}
                  aoFimTexto={(id) => aoFimTexto(p.id, id)}
                  aoApagarTexto={(id) => apagarElemento(p.id, id)}
                  aoSelecionarTexto={setEditandoTexto}
                  />
              ))}
              {paginas.length > 0 && !infinito && (
                <div className="caderno-puxar" ref={puxarRef} aria-hidden="true"
                  style={(() => {
                    const ult = paginas[paginas.length - 1];
                    const lg = larguraNaTela(ult);
                    if (lateral) return { width: Math.max(160, larguraArea * 0.6) };
                    return { width: lg ? `${Math.round(lg)}px` : undefined, minHeight: modoPagina ? Math.max(200, alturaArea * 0.6) : undefined };
                  })()}>
                  {ultimaVazia ? <p className="caderno-puxar-vazia">{t.paginas.puxarVazia}</p> : (
                    <div className="caderno-fantasma" ref={fantasmaRef} data-pronto="0"
                      style={lateral ? { height: `${Math.max(240, alturaArea - 24) * zoom}px` } : undefined}>
                      <span className="caderno-fantasma-texto puxe">{t.paginas.puxar}</span>
                      <span className="caderno-fantasma-texto solte">{t.paginas.solte}</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
        {ehTexto && !apresentando && <TiraDoTexto fixa={ferramenta === "texto" && ehPaginaTexto(sel)} editando={editandoTexto} aoSlot={setSlotTexto} />}
        {apresentando && (
          <div className="caderno-apresentar-barra" role="toolbar" aria-label={t.apresentar.barra}>
            <Button className="botao-icone" onPress={() => irRelativo(-1)} isDisabled={indiceSel <= 0} aria-label={t.trava.anterior}><ChevronLeft aria-hidden="true" size="1.2em" /></Button>
            <span className="caderno-apresentar-num" aria-live="polite">{t.posicao(indiceSel + 1, paginas.length)}</span>
            <Button className="botao-icone" onPress={() => irRelativo(1)} isDisabled={indiceSel >= paginas.length - 1} aria-label={t.trava.proxima}><ChevronRight aria-hidden="true" size="1.2em" /></Button>
            <Button className={ferramenta === "laser" ? "botao-icone ativo" : "botao-icone"} onPress={() => escolherFerramenta("laser")} aria-pressed={ferramenta === "laser"} aria-label={t.ferramentas.nomes.laser}><IconeLaser aria-hidden="true" size="1.1em" /></Button>
            <Button className={ferramenta === "caneta" ? "botao-icone ativo" : "botao-icone"} onPress={() => escolherFerramenta("caneta")} aria-pressed={ferramenta === "caneta"} aria-label={t.ferramentas.nomes.caneta}><PenLine aria-hidden="true" size="1.1em" /></Button>
            <Button className="botao pequeno" onPress={sairDeApresentar}>{t.apresentar.sair}</Button>
          </div>
        )}
        </div>
      </div>

      {!telaLimpa && (
        <MargemCaderno lado={lado} estreita={estreita} quadro={infinito} ferramenta={ferramenta} escrita={ultimaEscrita}
          aoFerramenta={(g) => { setMaoFixa(false); escolherFerramenta(g === "escrita" ? ultimaEscrita : g === "selecionar" ? ultimaSelecao : g); }}
          tintas={tintas} cor={cor} aoTinta={porCor}
          balao={balao} aoBalao={(q, e) => { if (dicaMargem) fecharDica(); abrirBalao(q, e); }} aoFecharBalao={fecharBalao}
          estojoEmUso={travada ? "trava" : maoFixa ? "mao" : regua ? "regua" : null}
          iaAberta={painel === "ia"} aoIa={() => { fecharBalao(); setPainel(painel === "ia" ? null : "ia"); }}
          aoDesfazer={() => andar(-1)} aoRefazer={() => andar(1)} podeDesfazer={podeDesfazer} podeRefazer={podeRefazer} />
      )}
      </div>

      {telaLimpa && !apresentando && (
        <BotaoCad desenho={DESENHO_ESCRITA[ultimaEscrita]} nome={tm.sairCheia} className="cad-volta" aoTocar={() => setTelaLimpa(false)} />
      )}
      {dicaMargem && !balao && !telaLimpa && !(sel && ehRecente(sel.id)) && paginas.length > 0 && (
        <div className="cad-dica" role="note"><p>{tm.dica}</p><button type="button" className="cad-dica-ok" onClick={fecharDica}>{tm.dicaEntendi}</button></div>
      )}
      {balao && balao.qual === "escrita" && (
        <Balao aberto={balao} lado={lado} rotulo={tm.escrever} aoFechar={fecharBalao}>
          <BalaoEscrita ferramenta={ehEscrita(ferramenta) ? ferramenta : ultimaEscrita} aoFerramenta={escolherFerramenta} cor={cor} favoritos={favoritos} aoCor={porCor} aoPrevia={setCorPrevia}
            ajustes={ajustes} espessuras={espessuras} aoEspessura={(f, n) => gravarAjuste(f, { tamanho: n })} modeloPincel={modeloPincel} aoModeloPincel={mudarModeloPincel}
            aoAjustar={(f) => { fecharBalao(); setAjustando(f); }} />
        </Balao>
      )}
      {balao && balao.qual === "borracha" && (
        <Balao aberto={balao} lado={lado} rotulo={tm.oQueApagar} aoFechar={fecharBalao}>
          <h2>{tm.oQueApagar}</h2>
          <EscolhasBalao rotulo={tm.oQueApagar} valor={opcoes.borrachaSoMarca ? "marca" : modoBorracha}
            aoMudar={(v) => { mudarOpcoes({ borrachaSoMarca: v === "marca" }); if (v !== "marca") mudarModoBorracha(v); }}
            opcoes={[{ valor: "pedaco", nome: tm.apagar.pedaco, desenho: "borracha" }, { valor: "objeto", nome: tm.apagar.objeto, desenho: "caneta" }, { valor: "marca", nome: tm.apagar.marca, desenho: "marcatexto" }]} />
          <h2>{tm.grossura}</h2>
          <Grossuras valores={espessuras.borracha ?? ESPESSURAS_PADRAO.borracha} atual={ajustes.borracha.tamanho} aoEscolher={(n) => gravarAjuste("borracha", { tamanho: n })} aoAjustar={() => { fecharBalao(); setAjustando("borracha"); }} />
          <div className="cad-lista"><LinhaBalao desenho="estojo" nome={tm.ajustesDe(t.ferramentas.nomes.borracha)} ajuda={tm.ajustesBorracha} aoTocar={() => { fecharBalao(); setAjustando("borracha"); }} /></div>
        </Balao>
      )}
      {balao && balao.qual === "selecionar" && (
        <Balao aberto={balao} lado={lado} rotulo={tm.comoSelecionar} aoFechar={fecharBalao}>
          <h2>{tm.comoSelecionar}</h2>
          <EscolhasBalao rotulo={tm.comoSelecionar} valor={ferramenta === "selecao" ? "selecao" : "laco"} aoMudar={(v) => escolherFerramenta(v)}
            opcoes={[{ valor: "laco", nome: tm.rodear, desenho: "selecionar" }, { valor: "selecao", nome: tm.retangulo, desenho: "caixa" }]} />
          <p className="cad-ajuda">{tm.selecionarAjuda}</p>
          <div className="cad-lista"><LinhaBalao desenho="mais" nome={tm.somar} ajuda={tm.somarAjuda} ligado={acrescentar} aoTocar={() => setAcrescentar(!acrescentar)} /></div>
        </Balao>
      )}
      {balao && balao.qual === "texto" && (
        <Balao aberto={balao} lado={lado} rotulo={tm.digitar} aoFechar={fecharBalao}>
          <h2>{tm.digitar}</h2>
          <EscolhasBalao rotulo={tm.digitar} valor={ferramenta === "nota" ? "nota" : "texto"} aoMudar={(v) => escolherFerramenta(v)}
            opcoes={[{ valor: "texto", nome: ehPaginaTexto(sel) ? tm.textoPagina : tm.textoSolto, desenho: "texto" }, { valor: "nota", nome: tm.nota, desenho: "nota" }]} />
          {!(ehPaginaTexto(sel) && ferramenta === "texto") && (
            <>
              <h2>{tm.letra}</h2>
              <SubTextoPadrao tamanho={tamTexto} aoTamanho={mudarTamTexto} negrito={negritoTexto} aoNegrito={mudarNegritoTexto} />
              <h2>{tm.tintaTitulo(nomeDaCor(cor))}</h2>
              <Tintas cor={cor} guardadas={favoritos} aoCor={porCor} aoPrevia={setCorPrevia} />
            </>
          )}
        </Balao>
      )}
      {balao && balao.qual === "por" && (
        <Balao aberto={balao} lado={lado} rotulo={infinito ? tm.porQuadro : tm.por} aoFechar={fecharBalao}>
          <div className="cad-lista">
            {infinito && <LinhaBalao desenho="quadro" nome={tm.caixa} ajuda={tm.caixaAjuda} aoTocar={() => { fecharBalao(); caixaNoMeio(); }} />}
            {aula.linhaGravar(fecharBalao)}
            <LinhaBalao desenho="foto" nome={t.foto.menu} ajuda={t.foto.menuAjuda} aoTocar={() => { fecharBalao(); foto.escolher(); }} />
            <LinhaBalao desenho="imagem" nome={tm.imagem} aoTocar={() => { fecharBalao(); fileRef.current?.click(); }} />
            {!infinito && <LinhaBalao desenho="papel" nome={tm.pdf} aoTocar={() => { fecharBalao(); importarRef.current?.click(); }} />}
            <LinhaBalao desenho="adesivo" nome={tm.adesivo} ajuda={tm.adesivoAjuda} aoTocar={() => { fecharBalao(); setAdesivosAberto(true); }} />
            <LinhaBalao desenho="livros" nome={tm.biblioteca} ajuda={tm.bibliotecaAjuda} aoTocar={() => { fecharBalao(); setPainel("biblioteca"); }} />
            <LinhaBalao desenho="conversa" nome={tm.desenhoIa} aoTocar={() => { fecharBalao(); setIaAberta(true); }} />
          </div>
        </Balao>
      )}
      {balao && balao.qual === "estojo" && (
        <Balao aberto={balao} lado={lado} rotulo={tm.mais} aoFechar={fecharBalao}>
          {grupoDe(ferramenta) === "forma" && (
            <BalaoFormas ferramenta={ferramenta} forma={ajusteForma} aoForma={mudarForma} aoFerramenta={escolherFerramenta} cor={cor} favoritos={favoritos} aoCor={porCor} aoPrevia={setCorPrevia}
              espessuras={espessuras.forma ?? ESPESSURAS_FORMA} aoAjustar={() => { fecharBalao(); setAjustando(ferramenta); }} />
          )}
          {ferramenta === "laser" && (
            <>
              <h2>{t.contexto.corLaser}</h2>
              <div className="cad-tintas" role="group" aria-label={t.contexto.corLaser}>
                {CORES_LASER.map((k, i) => <Gota key={k} cor={k} i={i} escolhida={opcoes.corLaser === k} nome={t.contexto.coresLaser[k as keyof typeof t.contexto.coresLaser]} aoTocar={() => mudarOpcoes({ corLaser: k })} />)}
              </div>
            </>
          )}
          <div className="cad-lista">
            <LinhaBalao desenho="formas" nome={tm.formas} ligado={grupoDe(ferramenta) === "forma"} aoTocar={() => { setMaoFixa(false); escolherFerramenta(grupoDe(ferramenta) === "forma" ? ultimaEscrita : "forma"); }} />
            <LinhaBalao desenho="fita" nome={t.fita.nome} ajuda={t.fita.ajuda} ligado={ferramenta === "fita"} aoTocar={() => { fecharBalao(); setMaoFixa(false); escolherFerramenta(ferramenta === "fita" ? ultimaEscrita : "fita"); }} />
            {temFitas && (
              <div className="cad-pares">
                <button type="button" onClick={() => mostrarTodas(false, idsFitas)}>{t.fita.cobrirTudo}</button>
                <button type="button" onClick={() => mostrarTodas(true, idsFitas)}>{t.fita.mostrarTudo}</button>
              </div>
            )}
            <LinhaBalao desenho="regua" nome={tm.regua} ajuda={tm.reguaAjuda} ligado={regua !== null} aoTocar={() => { fecharBalao(); alternarRegua(); }} />
            <LinhaBalao desenho="laser" nome={tm.laser} ajuda={tm.laserAjuda} ligado={ferramenta === "laser"} aoTocar={() => { setMaoFixa(false); escolherFerramenta(ferramenta === "laser" ? ultimaEscrita : "laser"); }} />
            <LinhaBalao desenho="mao" nome={infinito ? tm.maoQuadro : tm.mao} ajuda={tm.maoAjuda} ligado={maoFixa} aoTocar={() => { fecharBalao(); setMaoFixa(!maoFixa); }} />
            <LinhaBalao desenho="trava" nome={tm.travar} ajuda={tm.travarAjuda} ligado={travada} aoTocar={() => { fecharBalao(); mudarTravada(!travada); }} />
            <LinhaBalao desenho="dedo" nome={tm.dedo} ajuda={tm.dedoAjuda} ligado={!soCaneta} aoTocar={() => { fecharBalao(); mudarSoCaneta(!soCaneta); }} />
            {estreita && <LinhaBalao desenho="refazer" nome={tm.refazer} desligado={!podeRefazer} aoTocar={() => andar(1)} />}
          </div>
        </Balao>
      )}
      {balao && balao.qual === "paginas" && (
        <Balao aberto={balao} lado="cima" rotulo={tm.paginas} aoFechar={fecharBalao}>
          <h2>{tm.paginas}</h2>
          <div className="cad-minis">
            {paginas.slice(Math.max(0, Math.min(indiceSel - 2, paginas.length - 6)), Math.max(0, Math.min(indiceSel - 2, paginas.length - 6)) + 6).map((p) => {
              const n = paginas.indexOf(p) + 1;
              return (
                <button key={p.id} type="button" aria-current={p.id === selId ? "page" : undefined} aria-label={t.painel.irPara(n, p.titulo)} onClick={() => { fecharBalao(); irPara(p.id); }}>
                  <MiniaturaPagina pagina={p} cena={cenas[p.id]} imagemUrl={imagemUrl} largura={92} /><span>{p.titulo || n}</span>
                </button>
              );
            })}
          </div>
          <div className="cad-lista">
            <LinhaBalao desenho="mais" nome={tm.nova} aoTocar={() => { fecharBalao(); setAdicionando(true); }} />
            <LinhaBalao desenho="paginas" nome={tm.todas} ajuda={tm.todasAjuda} aoTocar={() => { fecharBalao(); setVisaoPaginas(true); }} />
            <LinhaBalao desenho="duas" nome={tm.aoLado} ligado={painel === "paginas"} aoTocar={() => { fecharBalao(); setPainel(painel === "paginas" ? null : "paginas"); }} />
            <LinhaBalao desenho="lupa" nome={t.procurar.aqui} aoTocar={() => trocarBalao("procurar")} />
            {sel && <LinhaBalao desenho="marcador" nome={sel.marcado ? tm.desmarcar : tm.marcar} aoTocar={() => { fecharBalao(); void salvar({ ...sel, marcado: !sel.marcado }); }} />}
          </div>
          <div className="cad-lista"><LinhaBalao desenho="lixeira" nome={t.apagados.tituloPaginas} ajuda={t.apagados.ajudaPaginas} aoTocar={() => { fecharBalao(); setApagados(true); }} /></div>
          <h2>{tm.comoVer}</h2>
          <EscolhasBalao rotulo={tm.comoVer} valor={lateral ? "lado" : encaixe} aoMudar={(v) => { if (v === "lado") mudarLateral(true); else { mudarLateral(false); mudarEncaixe(v); } }}
            opcoes={[{ valor: "largura", nome: tm.verLargura, desenho: "largura" }, { valor: "pagina", nome: tm.verInteira, desenho: "inteira" }, { valor: "lado", nome: tm.verLado, desenho: "duas" }]} />
        </Balao>
      )}
      {balao && balao.qual === "procurar" && (
        <Balao aberto={balao} lado="cima" rotulo={infinito ? t.procurar.quadro : t.procurar.aqui} aoFechar={fecharBalao}>
          <h2>{infinito ? t.procurar.quadro : t.procurar.aqui}</h2>
          <ProcurarNosCadernos cadernoId={caderno.id} aoIr={(a) => { fecharBalao(); pedirAchado(a); }} />
        </Balao>
      )}
      <JanelaLigar aberta={ligando} atual={ligacaoSel} caderno={caderno} paginas={paginas} aqui={selPid} Miniatura={(p) => <MiniaturaPagina pagina={p} cena={cenas[p.id]} imagemUrl={imagemUrl} largura={92} />}
        aoFechar={() => setLigando(false)} aoLigar={ligarA} />
      <JanelaApagados aberta={apagados} cadernoId={caderno.id} Miniatura={MiniaturaPagina} aoFechar={() => setApagados(false)} aoVoltou={() => void carregar()} />
      {balao && balao.qual === "lugares" && quadro && (
        <Balao aberto={balao} lado="cima" rotulo={tm.lugares.titulo} aoFechar={fecharBalao}>
          <Lugares lugares={lugares} atual={lugarAqui} pagina={quadro} cena={cenas[quadro.id]} imagemUrl={imagemUrl} medida={MEDIDA} largura={medidaDe(quadro.tamanho).largura} zoom={zoom} Miniatura={MiniaturaPagina}
            sugestao={() => (vista ? nomeDoLugar(cenas[quadro.id]?.elementos ?? [], vista, lugares.length, MEDIDA, textoLiso) : "")}
            aoIr={(l) => { fecharBalao(); irParaArea(l); }} aoInteiro={() => { fecharBalao(); verInteiro(); }}
            aoGuardar={(nome) => { if (vista) guardarLugares([...lugares, { id: crypto.randomUUID(), nome, ...vista }]); }}
            aoNome={(id, nome) => guardarLugares(lugares.map((l) => (l.id === id ? { ...l, nome } : l)))} aoTirar={(id) => guardarLugares(lugares.filter((l) => l.id !== id))}
            aoZoom={(f) => { const el = area.current; if (el) aplicarZoom(zoomRef.current * f, el.clientWidth / 2, el.clientHeight / 2); }} />
          <div className="cad-lista"><LinhaBalao desenho="lupa" nome={t.procurar.quadro} aoTocar={() => trocarBalao("procurar")} /></div>
        </Balao>
      )}
      {balao && balao.qual === "menu" && (
        <Balao aberto={balao} lado="cima" rotulo={tm.menu} aoFechar={fecharBalao}>
          <div className="cad-lista">
            <LinhaBalao desenho="papel" nome={tm.papel} aoTocar={() => { fecharBalao(); setEditor(true); }} />
            {fotosDe(sel?.papel).length > 0 && <LinhaBalao desenho="foto" nome={t.foto.deOnde} ajuda={t.foto.deOndeAjuda} aoTocar={() => { fecharBalao(); marcarLida(sel!.id); refazerFoto(); }} />}
            {aula.linhaLista(fecharBalao)}
            {!infinito && <LinhaBalao desenho="apresentar" nome={tm.apresentar} aoTocar={() => { fecharBalao(); apresentar(); }} />}
            {estreita && <LinhaBalao desenho="cheia" nome={tm.cheia} aoTocar={() => { fecharBalao(); setTelaLimpa(true); }} />}
            <LinhaBalao desenho="ajustes" nome={tm.configuracoes} aoTocar={() => { fecharBalao(); setConfigAberta(true); }} />
            <LinhaBalao desenho="tudo" nome={tm.menuApp} aoTocar={() => { fecharBalao(); window.dispatchEvent(new Event(ABRIR_MENU)); }} />
          </div>
          <h2>{tm.enviar}</h2>
          <div className="cad-lista">{envio.itens.map((o) => <LinhaBalao key={o.id} desenho="enviar" nome={o.nome} desligado={envio.ocupado || !paginas.length} aoTocar={() => { fecharBalao(); envio.escolher(o.id); }} />)}</div>
        </Balao>
      )}
      {envio.janelas}
      {foto.tela}
      {sel && <ConferirFoto key={sel.id} raiz={telaRef} pagina={sel.id} fotos={fotosDe(sel.papel)} aberto={ehRecente(sel.id)} aoFechar={refazerFoto}
        aoMudarCaixa={(id, i, palavra) => mudarCena(sel.id, { elementos: (cenasRef.current[sel.id]?.elementos ?? []).map((e) => (e.id === id && e.tipo === "texto" ? { ...e, texto: resolverDuvida(e.texto, i, palavra) } : e)) })} />}

      <Janela titulo={t.adicionar.titulo} aberta={adicionando} aoFechar={() => setAdicionando(false)}>
        {adicionando && (
          <AdicionarPagina atual={modeloDeFolha(sel, paginas)} total={paginas.length}
            aoAdicionar={(onde, tamanhoNovo, papel) => { setAdicionando(false); void adicionar(true, onde, tamanhoNovo, papel); }}
            aoImportar={(lista, onde) => { setAdicionando(false); void importarArquivos(lista, onde); }}
            aoCancelar={() => setAdicionando(false)} />
        )}
      </Janela>

      <input ref={importarRef} type="file" hidden multiple accept=".pdf,application/pdf,image/*" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void importarArquivos(l, "depois"); }} />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void inserirImagem(f, f.name); e.target.value = ""; }} />
      <input ref={trocaRef} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0], a = alvoTroca.current;
        e.target.value = "";
        if (!f || !a) return;
        // A imagem nova fica no mesmo lugar, com a mesma largura (a altura segue a proporção dela).
        void tamanhoImagem(f).then(({ w, h }) => substituirImagem(a.pid, a.el, f, { altura: a.el.largura * (h / w) }));
      }} />
      {editImg && imagemUrl(editImg.el.anexoId) && (
        <EditarImagem url={imagemUrl(editImg.el.anexoId)!} modo={editImg.modo} aoFechar={() => setEditImg(null)}
          aoAplicar={(b, r) => {
            const { pid, el } = editImg;
            if (!r) return substituirImagem(pid, el, b);
            return substituirImagem(pid, el, b, { x: el.x + el.largura * r.x, y: el.y + el.altura * r.y, largura: el.largura * r.w, altura: el.altura * r.h });
          }} />
      )}

      <Janela titulo={t.imagemIa.titulo} aberta={iaAberta} aoFechar={() => setIaAberta(false)}>
        {iaAberta && <CriarImagemIa ia={ia} aoMudarIa={setIa} aoInserir={inserirDaIa} />}
      </Janela>

      <Janela titulo={t.adesivos.titulo} aberta={adesivosAberto} aoFechar={() => setAdesivosAberto(false)}>
        {adesivosAberto && <AdesivosPainel dono={sel?.id ?? caderno.id} aoInserir={inserirAdesivo} previa={previaDaBiblioteca}
          aoUsar={(i, d) => { setAdesivosAberto(false); void usarDaBiblioteca(i, d); }} aoArrumar={() => { setAdesivosAberto(false); setPainel("biblioteca"); }} />}
      </Janela>

      <Janela titulo={ajustando ? t.ferramentas.ajustesDe(t.ferramentas.nomes[ajustando]) : ""} aberta={ajustando !== null} aoFechar={() => setAjustando(null)} pequena>
        {ajustando && (ajustando === "texto" || ajustando === "nota"
          ? <AjustesTexto tamanho={tamTexto} cor={cor} aoMudar={mudarTamTexto} aoFechar={() => setAjustando(null)} />
          : ajustando === "forma" || ajustando === "seta"
          ? <AjustesForma ajuste={ajusteForma} seta={ajustando === "seta"} cor={cor} aoMudar={mudarForma} aoFechar={() => setAjustando(null)} />
          : ajustando === "borracha"
          ? <AjustesBorracha volta={opcoes.borrachaVolta} aoVolta={(v) => mudarOpcoes({ borrachaVolta: v })} tamanho={ajustes.borracha.tamanho} modo={modoBorracha} aoModo={mudarModoBorracha} aoMudar={(n) => mudarAjuste("borracha", { tamanho: n })} aoFechar={() => setAjustando(null)} />
          : ajustando === "laco" || ajustando === "selecao" || ajustando === "laser" || ajustando === "fita"
          ? null
          : <AjustesFerramenta opcoes={opcoes} aoOpcoes={mudarOpcoes} ferramenta={ajustando} ajuste={ajustes[ajustando]} modeloPincel={modeloPincel} aoMudar={(patch) => mudarAjuste(ajustando, patch)} aoFechar={() => setAjustando(null)} />)}
      </Janela>

      <Janela titulo={t.folha.titulo} aberta={editor} aoFechar={() => setEditor(false)}>
        {editor && <EditorFolha ia={ia} aoMudarIa={setIa} inicial={sel ? folhaDe(sel) : papelPadrao()} tamanho={sel?.tamanho ?? "a4"} total={paginas.length} atual={Math.max(1, paginas.findIndex((p) => p.id === selId) + 1)} aoAplicar={aplicarFolha} aoFechar={() => setEditor(false)} />}
      </Janela>

      <Janela titulo={t.config.titulo} aberta={configAberta} aoFechar={() => setConfigAberta(false)} pequena>
        <div className="formulario">
          <Interruptor rotulo={t.config.soCaneta} ligado={soCaneta} aoMudar={mudarSoCaneta} />
          <p className="campo-ajuda">{t.config.soCanetaAjuda}</p>
          <Interruptor rotulo={t.config.trava} ligado={travada} aoMudar={mudarTravada} />
          <p className="campo-ajuda">{t.config.travaAjuda}</p>
          <Segmentado rotulo={t.config.rolagem} valor={lateral ? "lateral" : "vertical"} aoMudar={(v) => mudarLateral(v === "lateral")}
            opcoes={[{ valor: "vertical", nome: t.config.rolagens.vertical }, { valor: "lateral", nome: t.config.rolagens.lateral }]} />
          {!lateral && (
            <>
              <Segmentado rotulo={t.encaixe.rotulo} valor={encaixe} aoMudar={(v) => mudarEncaixe(v as Encaixe)}
                opcoes={[{ valor: "pagina", nome: t.encaixe.opcoes.pagina }, { valor: "largura", nome: t.encaixe.opcoes.largura }]} />
              <p className="campo-ajuda">{t.encaixe.ajuda}</p>
            </>
          )}
          <Segmentado rotulo={t.painel.lado} valor={ladoPainel} aoMudar={(v) => setLadoPainel(v as "esquerda" | "direita")}
            opcoes={[{ valor: "esquerda", nome: t.painel.esquerda }, { valor: "direita", nome: t.painel.direita }]} />
          <div className="campo">
            <label className="campo-rotulo" htmlFor="caderno-tema">{t.temaCaderno.tema}</label>
            <select id="caderno-tema" className="entrada-texto sozinha" value={temaCaderno.escolha.tema} onChange={(e) => temaCaderno.mudar({ ...temaCaderno.escolha, tema: e.target.value })}>
              <option value="">{t.temaCaderno.igual}</option>
              {temaCaderno.temas.map((tm) => <option key={tm.id} value={tm.id}>{tm.nome}</option>)}
            </select>
          </div>
          <Segmentado rotulo={t.temaCaderno.modo} valor={temaCaderno.escolha.modo} aoMudar={(v) => temaCaderno.mudar({ ...temaCaderno.escolha, modo: v as "igual" | "claro" | "escuro" })}
            opcoes={[{ valor: "igual", nome: t.temaCaderno.igualModo }, { valor: "claro", nome: t.temaCaderno.claro }, { valor: "escuro", nome: t.temaCaderno.escuro }]} />
          <p className="campo-ajuda">{t.temaCaderno.ajuda}</p>
          <Interruptor rotulo={t.gestos.ligar} ligado={gestosLigados} aoMudar={mudarGestos} />
          <ul className="campo-ajuda caderno-lista-gestos">{t.gestos.lista.map((g) => <li key={g}>{g}</li>)}</ul>
          <Segmentado rotulo={t.config.unidadeRegua} valor={unidadeRegua} aoMudar={(v) => mudarUnidadeRegua(v as UnidadeRegua)}
            opcoes={[{ valor: "cm", nome: t.regua.unidades.cm }, { valor: "mm", nome: t.regua.unidades.mm }]} />
          <Segmentado rotulo={t.config.borracha} valor={modoBorracha} aoMudar={(v) => mudarModoBorracha(v as ModoBorracha)}
            opcoes={[{ valor: "pedaco", nome: t.borracha.modos.pedaco }, { valor: "objeto", nome: t.borracha.modos.objeto }]} />
          {!estreita && <Segmentado rotulo={t.config.posBarra} valor={ladoEscolhido} aoMudar={(v) => mudarLado(v as LadoMargem)}
            opcoes={LADOS_MARGEM.map((p) => ({ valor: p, nome: t.config.posicoes[p] }))} />}
          <div className="campo">
            <span className="campo-rotulo">{t.config.zoom} <span className="texto-suave">{Math.round(zoom * 100)}%</span></span>
            <div className="botoes">
              <Button className="botao" onPress={() => { const el = area.current; if (el) aplicarZoom(Math.round((zoom - 0.25) * 4) / 4, el.clientWidth / 2, el.clientHeight / 2); }} aria-label={t.config.zoomMenos}>−</Button>
              <Button className="botao" onPress={voltarZoom}>{t.config.zoomPadrao}</Button>
              <Button className="botao" onPress={() => { const el = area.current; if (el) aplicarZoom(Math.round((zoom + 0.25) * 4) / 4, el.clientWidth / 2, el.clientHeight / 2); }} aria-label={t.config.zoomMais}>+</Button>
            </div>
            <p className="campo-ajuda">{t.config.zoomAjuda}</p>
          </div>
          <div className="janela-acoes">
            <Button className="botao principal" onPress={() => setConfigAberta(false)}>{textos.comum.fechar}</Button>
          </div>
        </div>
      </Janela>

    </div>
  );
}

/** Os elementos desenhados de uma cena (traços, formas e imagens), em SVG. */
const DesenhoEstatico = memo(function DesenhoEstatico({ elementos, imagemUrl, corte = 0 }: { elementos: Elemento[]; imagemUrl: (id: string) => string | undefined; corte?: number }) {
  return (
    <>
      {elementos.map((el) => {
        // Ouvindo a aula: o que só foi escrito mais adiante aparece mais claro.
        if (corte && el.tipo !== "texto" && depoisDoCorte(el.em, corte)) return <g key={el.id} className="aula-depois"><DesenhoEstatico elementos={[{ ...el, em: undefined }]} imagemUrl={imagemUrl} /></g>;
        if (el.tipo === "traco") return <TracoSvg key={el.id} traco={el} />;
        if (ehFita(el)) return null; // tem camada própria, por cima de tudo
        if (el.tipo === "forma") return <path key={el.id} d={caminhoDeForma(el)} fill={el.preenche ?? "none"} stroke={el.cor} strokeWidth={el.espessura} strokeLinecap="round" strokeLinejoin="round" />;
        if (el.tipo === "imagem") {
          const u = imagemUrl(el.anexoId);
          if (!u) return null;
          const giro = el.rot ? `rotate(${el.rot} ${el.x + el.largura / 2} ${el.y + el.altura / 2})` : undefined;
          return <image key={el.id} href={u} x={el.x} y={el.y} width={el.largura} height={el.altura} preserveAspectRatio="none" transform={giro} />;
        }
        return null;
      })}
    </>
  );
});

/** O desenho da folha aberta: acompanha a aula que está tocando, se houver. */
const DesenhoComAula = memo(function DesenhoComAula({ elementos, imagemUrl }: { elementos: Elemento[]; imagemUrl: (id: string) => string | undefined }) {
  const horas = useMemo(() => elementos.flatMap((e) => (e.em ? [e.em] : [])), [elementos]);
  const corte = useDoTocador((e) => (horas.length ? corteAgora(e, horas) : 0));
  return <DesenhoEstatico elementos={elementos} imagemUrl={imagemUrl} corte={corte} />;
});

/** Ouvindo a aula com "Tocar na escrita": um toque no que foi escrito leva ao som daquele momento. */
function CamadaOuvir({ elementos, escala, aoNada }: { elementos: Elemento[]; escala: number; aoNada: (recado: string) => void }) {
  const tocar = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / escala, y = (e.clientY - r.top) / escala;
    // O mais de cima primeiro, com folga crescente: a ponta do dedo não acerta um traço fino.
    let achou: Elemento | undefined;
    for (const folga of [6, 16, 30]) { achou = [...elementos].reverse().find((el) => el.em && elementoNoPonto(el, x, y, folga / escala, MEDIDA)); if (achou) break; }
    const noTexto = achou ? null : document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest<HTMLElement>("[data-em]")).find((n) => n && e.currentTarget.parentElement?.contains(n));
    const em = achou?.em ?? Number(noTexto?.dataset.em);
    if (!em) aoNada(t.aula.nadaAqui);
    else if (!ouvirEscrita(em)) aoNada(t.aula.foraDaAula);
  };
  return <div className="aula-camada" onClick={tocar} />;
}

/** Os textos de uma miniatura (só para ver). */
const TextosDaMini = ({ elementos: els }: { elementos: Elemento[] }) => (
  <>
      {els.filter((e): e is Texto => e.tipo === "texto").map((tx) => (
        <div key={tx.id} className="caderno-mini-texto" style={{ left: tx.x, top: tx.y, maxWidth: tx.largura, ...((tx.alinhamento ?? "esquerda") !== "esquerda" ? { width: tx.largura } : {}), color: tx.cor, fontSize: tx.tamanho, fontFamily: fonteCss(tx.fonte), textAlign: ALINHAR_CSS[tx.alinhamento ?? "esquerda"], ...(tx.fundo ? { background: tx.fundo, padding: "7px 9px", borderRadius: 5 } : {}) }}
          dangerouslySetInnerHTML={{ __html: htmlDaCaixa(tx.texto) }} />
      ))}
  </>
);

/** Miniatura de um adesivo da pessoa: só o que ela guardou, inteiro, no espaço que houver. */
const MiniaturaObjetos = memo(function MiniaturaObjetos({ cena, largura, altura, caixa }: { cena: Cena; largura: number; altura: number; caixa: { largura: number; altura: number } }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    for (const e of cena.elementos) if (e.tipo === "imagem") void api.imagemAnexo(e.anexoId).then((u) => { if (vivo) setUrls((m) => ({ ...m, [e.anexoId]: u })); }, () => {});
    return () => { vivo = false; };
  }, [cena]);
  const k = Math.min(caixa.largura / largura, caixa.altura / altura);
  return (
    <div className="caderno-mini-objetos" style={{ width: largura * k, height: altura * k }} aria-hidden="true">
      <div className="caderno-mini-miolo" style={{ width: largura, height: altura, transform: `scale(${k})` }}>
        <svg className="caderno-mini-desenho" viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none"><DesenhoEstatico elementos={cena.elementos} imagemUrl={(id) => urls[id]} /></svg>
        <TextosDaMini elementos={cena.elementos} />
      </div>
    </div>
  );
});

/** Miniatura da página com o que está nela (folha, desenho e textos), para a
 *  visão de páginas. Desenha no tamanho real e reduz (fica fiel ao original). */
const MiniaturaPagina = memo(function MiniaturaPagina({ pagina, cena, imagemUrl, largura, sempre }: { pagina: PaginaCaderno; cena: Cena | undefined; imagemUrl: (id: string) => string | undefined; largura: number; /** Desenha mesmo fora da tela (exportar). */ sempre?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const perto = usePerto(ref, sempre);
  const med = medidaDe(pagina.tamanho);
  const k = largura / med.largura;
  const els = cena?.elementos ?? [];
  return (
    <div ref={ref} className="caderno-mini" style={{ width: largura, height: Math.round(med.altura * k) }} aria-hidden="true">
      <div className="caderno-mini-miolo" data-largura={med.largura} data-altura={med.altura} style={{ width: med.largura, height: med.altura, transform: `scale(${k})` }}>
        <Folha papel={folhaDe(pagina)} tamanho={pagina.tamanho} className="caderno-mini-folha" imagemUrl={imagemUrl} />
        {perto && cena?.documento && <DocumentoEstatico html={cena.documento} largura={med.largura} altura={med.altura} />}
        {perto && (
          <svg className="caderno-mini-desenho" viewBox={`0 0 ${med.largura} ${med.altura}`} preserveAspectRatio="none">
            <DesenhoEstatico elementos={els} imagemUrl={imagemUrl} />
          </svg>
        )}
        {perto && <TextosDaMini elementos={els} />}
      </div>
    </div>
  );
});

/** Visão das páginas (como as miniaturas do Goodnotes): ir para uma página, dar
 *  nome, marcar, duplicar, mudar de lugar e apagar. Filtra as marcadas. */
/** Um cartão da visão das páginas que dá para arrastar (pela alça, com o mouse, o dedo ou o teclado). */
function ItemArrastavel({ id, desligado, className, refAtual, rotuloAlca, children }: { id: string; desligado: boolean; className: string; refAtual?: React.Ref<HTMLLIElement>; rotuloAlca: string; children: (alca: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: desligado });
  const juntar = (el: HTMLLIElement | null) => {
    setNodeRef(el);
    if (typeof refAtual === "function") refAtual(el);
    else if (refAtual && "current" in refAtual) (refAtual as React.MutableRefObject<HTMLLIElement | null>).current = el;
  };
  // Sem animação ao soltar no baixo estímulo (o cartão vai direto para o lugar).
  const estilo: React.CSSProperties = { transform: CSS.Transform.toString(transform), transition: semMovimento() ? undefined : transition, zIndex: isDragging ? 5 : undefined, opacity: isDragging ? 0.85 : undefined };
  const alca = desligado ? null : (
    <button type="button" ref={setActivatorNodeRef} className="botao-icone pequeno caderno-visao-alca" aria-label={rotuloAlca} title={rotuloAlca} {...attributes} {...listeners}>
      <GripVertical aria-hidden="true" size="1.05em" />
    </button>
  );
  return <li ref={juntar} className={className} style={estilo}>{children(alca)}</li>;
}

function VisaoPaginas({ paginas, cenas, imagemUrl, atualId, aoIr, aoFechar, aoSalvar, aoApagar, aoDuplicar, aoMover, aoMoverPara, aoAdicionar }: {
  paginas: PaginaCaderno[]; cenas: Record<string, Cena>; imagemUrl: (id: string) => string | undefined; atualId: string;
  aoIr: (id: string) => void; aoFechar: () => void; aoSalvar: (p: PaginaCaderno) => void; aoApagar: (id: string) => void;
  aoDuplicar: (id: string) => void; aoMover: (id: string, passo: -1 | 1) => void; aoMoverPara: (id: string, indice: number) => void; aoAdicionar: () => void;
}) {
  // Arrastar para mudar a ordem: mouse (depois de mexer um pouco, para o clique continuar
  // abrindo a página), dedo (segurando um instante) e teclado (Espaço na alça, setas, Espaço).
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const soltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const para = paginas.findIndex((p) => p.id === over.id);
    if (para >= 0) aoMoverPara(String(active.id), para);
  };
  const tv = t.visao;
  const [filtro, setFiltro] = useState<"todas" | "marcadas">("todas");
  const [nomeando, setNomeando] = useState<PaginaCaderno | null>(null);
  const [nome, setNome] = useState("");
  const [apagando, setApagando] = useState<PaginaCaderno | null>(null);
  const lista = paginas.map((p, i) => ({ p, n: i + 1 })).filter(({ p }) => filtro === "todas" || p.marcado);
  const atualRef = useRef<HTMLLIElement>(null);
  useEffect(() => { atualRef.current?.scrollIntoView({ block: "nearest" }); }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !nomeando && !apagando) aoFechar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aoFechar, nomeando, apagando]);
  return (
    <section className="caderno-visao" aria-labelledby="caderno-visao-titulo">
      <div className="caderno-visao-cabeca">
        <h2 id="caderno-visao-titulo">{tv.titulo}</h2>
        <Segmentado rotulo={tv.filtro} rotuloOculto valor={filtro} aoMudar={(v) => setFiltro(v as typeof filtro)}
          opcoes={[{ valor: "todas", nome: tv.todas(paginas.length) }, { valor: "marcadas", nome: tv.marcadas(paginas.filter((p) => p.marcado).length) }]} />
        <span className="linha-ajuste">
          <Button className="botao com-icone" onPress={aoAdicionar}><Plus aria-hidden="true" size="1em" /> {t.paginas.adicionar}</Button>
          <Button className="botao principal" onPress={aoFechar}>{tv.voltar}</Button>
        </span>
      </div>
      {lista.length === 0 ? <p className="texto-suave">{tv.nenhumaMarcada}</p> : (
        <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={soltar}
          accessibility={{ screenReaderInstructions: { draggable: tv.arrastarInstrucoes } }}>
        <SortableContext items={lista.map(({ p }) => p.id)} strategy={rectSortingStrategy}>
        <ul className="caderno-visao-grade">
          {lista.map(({ p, n }) => {
            const atual = p.id === atualId;
            const rotulo = p.titulo ? `${t.paginas.numero(n)}: ${p.titulo}` : t.paginas.numero(n);
            return (
              <ItemArrastavel key={p.id} id={p.id} desligado={filtro !== "todas" || paginas.length < 2} refAtual={atual ? atualRef : undefined}
                className={atual ? "caderno-visao-item atual" : "caderno-visao-item"} rotuloAlca={tv.arrastar(rotulo)}>
                {(alca) => (<>
                <button type="button" className="caderno-visao-mini" onClick={() => aoIr(p.id)} aria-label={tv.ir(rotulo)} aria-current={atual ? "page" : undefined}>
                  <MiniaturaPagina pagina={p} cena={cenas[p.id]} imagemUrl={imagemUrl} largura={150} />
                  {p.marcado && <span className="caderno-visao-marca" aria-hidden="true"><Bookmark size="0.95em" /></span>}
                </button>
                <div className="caderno-visao-pe">
                  {alca}
                  <span className="caderno-visao-num">{n}</span>
                  <span className="caderno-visao-nome quebra">{p.titulo}</span>
                  <MenuTrigger>
                    <Button className="botao-icone pequeno" aria-label={tv.acoes(rotulo)}><MoreHorizontal aria-hidden="true" size="1.1em" /></Button>
                    <Popover className="menu-popover" placement="bottom end">
                      <Menu className="menu-lista" aria-label={tv.acoes(rotulo)} onAction={(k) => {
                        if (k === "nome") { setNome(p.titulo); setNomeando(p); }
                        else if (k === "marcar") aoSalvar({ ...p, marcado: !p.marcado });
                        else if (k === "duplicar") aoDuplicar(p.id);
                        else if (k === "antes") aoMover(p.id, -1);
                        else if (k === "depois") aoMover(p.id, 1);
                        else if (k === "apagar") setApagando(p);
                      }}>
                        <MenuItem id="nome" className="menu-item">{p.titulo ? tv.renomear : tv.darNome}</MenuItem>
                        <MenuItem id="marcar" className="menu-item">{p.marcado ? t.paginas.desmarcar : t.paginas.marcar}</MenuItem>
                        <MenuItem id="duplicar" className="menu-item">{tv.duplicar}</MenuItem>
                        {n > 1 && <MenuItem id="antes" className="menu-item">{tv.paraAntes}</MenuItem>}
                        {n < paginas.length && <MenuItem id="depois" className="menu-item">{tv.paraDepois}</MenuItem>}
                        {paginas.length > 1 && <MenuItem id="apagar" className="menu-item perigo">{t.paginas.excluir}</MenuItem>}
                      </Menu>
                    </Popover>
                  </MenuTrigger>
                </div>
              </>)}
              </ItemArrastavel>
            );
          })}
        </ul>
        </SortableContext>
        </DndContext>
      )}
      <Janela titulo={tv.nomeTitulo} aberta={nomeando !== null} aoFechar={() => setNomeando(null)} pequena>
        {nomeando && (
          <Form className="formulario" onSubmit={(e) => { e.preventDefault(); aoSalvar({ ...nomeando, titulo: nome.trim() }); setNomeando(null); }}>
            <Campo rotulo={t.paginas.tituloCampo} valor={nome} aoMudar={setNome} autoFocus maximo={80} semDitado />
            <p className="campo-ajuda">{tv.nomeAjuda}</p>
            <div className="janela-acoes">
              <Button className="botao" onPress={() => setNomeando(null)}>{textos.comum.cancelar}</Button>
              <Button className="botao principal" type="submit">{textos.comum.salvar}</Button>
            </div>
          </Form>
        )}
      </Janela>
      <Confirmar titulo={t.paginas.excluir} texto={apagando ? tv.confirmarApagar(paginas.indexOf(apagando) + 1) : ""} confirmar={t.paginas.excluir}
        aberta={apagando !== null} aoCancelar={() => setApagando(null)} aoConfirmar={() => { if (apagando) aoApagar(apagando.id); setApagando(null); }} />
    </section>
  );
}

/** Janela "Adicionar página": onde (antes, depois, no fim), o tamanho e o modelo da folha. */
function AdicionarPagina({ atual, total, aoAdicionar, aoImportar, aoCancelar }: {
  atual: PaginaCaderno | undefined; total: number;
  aoAdicionar: (onde: OndeNova, tamanho: string | undefined, papel: Papel | undefined) => void;
  aoImportar: (arquivos: File[], onde: OndeNova) => void;
  aoCancelar: () => void;
}) {
  const ta = t.adicionar;
  const arquivoImportar = useRef<HTMLInputElement>(null);
  const [onde, setOnde] = useState<OndeNova>(total > 0 ? "depois" : "fim");
  const [tamanho, setTamanho] = useState<string>("igual");
  const [larg, setLarg] = useState(16);
  const [alt, setAlt] = useState(22);
  const [modelo, setModelo] = useState<ModeloPapel | "igual">("igual");
  const [tipo, setTipo] = useState<"mao" | "texto">(ehPaginaTexto(atual) ? "texto" : "mao");
  const base = atual ? semCapa(folhaDe(atual)) : papelPadrao();
  const confirmar = () => {
    const tam = tamanho === "igual" ? undefined : tamanho === "personalizado" ? `custom:${Math.round(larg * PX_CM)}x${Math.round(alt * PX_CM)}` : tamanho;
    const folha: PapelPagina = { ...base, ...(modelo === "igual" ? {} : { modelo }) };
    if (tipo === "texto") folha.texto = true; else delete folha.texto;
    aoAdicionar(onde, tam, folha);
  };
  return (
    <div className="formulario">
      {total > 0 && (
        <Segmentado rotulo={ta.onde} valor={onde} aoMudar={(v) => setOnde(v as OndeNova)}
          opcoes={[{ valor: "antes", nome: ta.antes }, { valor: "depois", nome: ta.depois }, { valor: "fim", nome: ta.fim }]} />
      )}
      <Segmentado rotulo={ta.tipo} valor={tipo} aoMudar={(v) => setTipo(v as typeof tipo)}
        opcoes={[{ valor: "mao", nome: ta.tipos.mao }, { valor: "texto", nome: ta.tipos.texto }]} />
      <p className="campo-ajuda">{ta.tiposAjuda[tipo]}</p>
      <div className="caderno-importar">
        <Button className="botao com-icone" onPress={() => arquivoImportar.current?.click()}><FileUp aria-hidden="true" size="1em" /> {ta.importar}</Button>
        <input ref={arquivoImportar} type="file" hidden multiple accept=".pdf,application/pdf,image/*"
          onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) aoImportar(l, onde); }} />
        <p className="campo-ajuda">{ta.importarAjuda}</p>
      </div>
      <div className="campo">
        <span className="campo-rotulo">{t.folha.modelo}</span>
        <div className="caderno-modelos">
          <button type="button" className={modelo === "igual" ? "caderno-modelo atual" : "caderno-modelo"} onClick={() => setModelo("igual")} aria-pressed={modelo === "igual"}>
            <Folha papel={base} tamanho="a5" className="caderno-modelo-mini" />
            <span className="pequeno">{ta.igual}</span>
          </button>
          {MODELOS_PAPEL.map((m) => (
            <button key={m} type="button" className={modelo === m ? "caderno-modelo atual" : "caderno-modelo"} onClick={() => setModelo(m as ModeloPapel)} aria-pressed={modelo === m}>
              <Folha papel={{ ...base, modelo: m as ModeloPapel }} tamanho="a5" className="caderno-modelo-mini" />
              <span className="pequeno">{t.folha.modelos[m as keyof typeof t.folha.modelos]}</span>
            </button>
          ))}
        </div>
      </div>
      <Segmentado rotulo={t.paginas.tamanho} valor={tamanho} aoMudar={setTamanho}
        opcoes={[{ valor: "igual", nome: ta.igual }, { valor: "a4", nome: t.paginas.tamanhos.a4 }, { valor: "a5", nome: t.paginas.tamanhos.a5 }, { valor: "carta", nome: t.paginas.tamanhos.carta }, { valor: "personalizado", nome: t.paginas.tamanhos.personalizado }]} />
      {tamanho === "personalizado" && (
        <div className="caderno-custom-tam">
          <label className="caderno-intervalo-campo">{t.paginas.largura}
            <input type="number" min={8} max={36} value={larg} onChange={(e) => setLarg(Math.min(36, Math.max(8, Number(e.target.value) || 8)))} aria-label={t.paginas.largura} /> cm
          </label>
          <label className="caderno-intervalo-campo">{t.paginas.altura}
            <input type="number" min={8} max={50} value={alt} onChange={(e) => setAlt(Math.min(50, Math.max(8, Number(e.target.value) || 8)))} aria-label={t.paginas.altura} /> cm
          </label>
        </div>
      )}
      <p className="campo-ajuda">{ta.ajuda}</p>
      <div className="janela-acoes">
        <Button className="botao" onPress={aoCancelar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" onPress={confirmar}>{t.paginas.adicionar}</Button>
      </div>
    </div>
  );
}

function PaginaView({ id, pagina, numero, selecionada, aoDocumento, aoContinuarTexto, fluir, cena, ferramenta, cor, ajuste, modeloPincel, forma, editandoTexto, selecionados, imagemUrl, soCaneta, multiToque, aoCaneta, opcoes, larguraTela, bloco, acrescentar, negritoTexto, slotTexto, aoTamTexto, regua, unidadeRegua, aoMudarRegua, aoUnidadeRegua, aoSelecionar, aoDesenhar, aoNovaForma, aoApagarParcial, aoApagarFim, aoNovoTexto, aoPatchTexto, aoFimTexto, aoApagarTexto, aoSelecionarTexto, aoSelecionarLaco, aoMoverSelecao, aoEscalarSelecao, aoRotacionarSelecao, aoOrdenarSelecao, aoNivelSelecao, aoAgrupar, aoDesagrupar, aoFimSelecao, aoApagarSelecao, aoEditarTexto, ligar, areaTransf, sobre, aoSeguir }: {
  /** Tocar no clipe de um objeto ligado. */
  aoSeguir: (l: Ligacao) => void;
  id: string; pagina: PaginaCaderno; numero?: number; selecionada?: boolean;
  /** Página de texto: o texto digitado mudou; e "continuar numa página nova". */
  aoDocumento: (html: string) => void; aoContinuarTexto: (resto: string) => void; fluir: boolean;
  cena: Cena; ferramenta: FerramentaUI; cor: string; ajuste: AjusteTraco; modeloPincel: ModeloPincel; forma: AjusteForma; editandoTexto: string; selecionados: string[]; imagemUrl: (id: string) => string | undefined;
  soCaneta: boolean; multiToque: React.RefObject<boolean>; aoCaneta: () => void; opcoes: OpcoesCaderno;
  /** Largura da página na tela (px, já com o zoom); 0 enquanto mede. */
  larguraTela: number;
  /** "Página inteira": o bloco ocupa a área toda (com o zoom) e a página fica no meio. */
  bloco: { largura: number; altura: number } | null;
  acrescentar: boolean;
  negritoTexto: boolean; slotTexto: HTMLElement | null; aoTamTexto: (n: number) => void;
  regua: Regua | null; unidadeRegua: UnidadeRegua; aoMudarRegua: (r: Regua) => void; aoUnidadeRegua: (u: UnidadeRegua) => void;
  aoSelecionar: () => void; aoDesenhar: (t: Traco) => void; aoNovaForma: (f: Forma) => void;
  aoApagarParcial: (x: number, y: number, raio: number) => void; aoApagarFim: () => void;
  aoNovoTexto: (x: number, y: number, largura?: number) => void; aoPatchTexto: (id: string, patch: Partial<Texto>) => void;
  aoMoverTexto: (id: string, x: number, y: number) => void; aoMoverFimTexto: () => void;
  aoFimTexto: (id: string) => void; aoApagarTexto: (id: string) => void; aoSelecionarTexto: (id: string) => void;
  aoSelecionarLaco: (ids: string[]) => void; aoMoverSelecao: (ids: string[], dx: number, dy: number) => void;
  aoEscalarSelecao: (ids: string[], ax: number, ay: number, fator: number) => void;
  aoRotacionarSelecao: (ids: string[], ax: number, ay: number, graus: number) => void; aoOrdenarSelecao: (frente: boolean) => void;
  aoNivelSelecao: (frente: boolean) => void; aoAgrupar: () => void; aoDesagrupar: () => void;
  aoFimSelecao: () => void; aoApagarSelecao: () => void; aoEditarTexto: (id: string) => void; areaTransf: AcoesArea;
  /** Quadro infinito: criar a próxima caixa e ligar a outra. */
  ligar?: LigarCaixas;
  /** Camada por cima da página (o corretor da escrita à mão), com a escala da tela. */
  sobre?: (escala: number) => React.ReactNode;
}) {
  const med = medidaDe(pagina.tamanho);
  const areaRef = useRef<HTMLDivElement>(null);
  const [larguraPx, setLarguraPx] = useState(0);
  const [slotAviso, setSlotAviso] = useState<HTMLDivElement | null>(null);
  const perto = usePerto(areaRef);
  const comTexto = useJaEstevePerto(perto || fluir || !!selecionada);
  useEffect(() => {
    const el = areaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setLarguraPx(el.clientWidth));
    ro.observe(el);
    setLarguraPx(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const escala = larguraPx ? larguraPx / med.largura : 0;
  const caixas = cena.elementos.filter((e): e is Texto => e.tipo === "texto");
  const modoSel = ferramenta === "laco" ? "laco" : ferramenta === "selecao" ? "selecao" : null;
  // "Página inteira": o bloco tem o tamanho da área e a página fica no meio dele
  // (assim nada da próxima aparece). "Largura toda": o bloco é a própria página.
  const larguraPg = larguraTela ? `${Math.round(larguraTela)}px` : "min(100%, 1500px)";
  // A seleção usa a tinta que aparece nesta folha (clara ou escura), qualquer que seja o tema.
  const folhaClara = corContraste(resolverCorFolha(folhaDe(pagina).corPapel, "#ffffff")) === "#1f2937";
  const tintaSel = { "--sel-tinta": folhaClara ? "#1c2948" : "#eef2fb", "--sel-papel": folhaClara ? "#ffffff" : "#1c2948" } as React.CSSProperties;
  const estiloBloco: React.CSSProperties = bloco ? { width: bloco.largura, height: bloco.altura } : { width: larguraPg };
  return (
    <section id={id} className={bloco ? "caderno-folha-bloco inteira" : "caderno-folha-bloco"} style={estiloBloco} aria-label={numero ? t.paginas.numero(numero) : undefined}>
      <div ref={areaRef} className="caderno-folha-area" style={{ ...tintaSel, aspectRatio: `${med.largura} / ${med.altura}`, width: bloco ? larguraPg : undefined }}
        onPointerDownCapture={aoSelecionar} onContextMenu={(e) => e.preventDefault()}>
        <Folha papel={folhaDe(pagina)} tamanho={pagina.tamanho} className="caderno-folha caderno-folha-fundo" imagemUrl={imagemUrl} />
        {ehPaginaTexto(pagina) && escala > 0 && comTexto && (
          <CamadaDocumento html={cena.documento ?? ""} editavel={ferramenta === "texto"} escala={escala} largura={med.largura} altura={med.altura}
            slot={selecionada ? slotTexto : null} slotAviso={slotAviso} aoMudar={aoDocumento} aoContinuar={aoContinuarTexto} fluir={fluir} />
        )}
        <SuperficieDesenho perto={perto} cena={cena} ferramenta={ferramenta} cor={cor} ajuste={ajuste} modeloPincel={modeloPincel} forma={forma} regua={regua} largura={med.largura} altura={med.altura} imagemUrl={imagemUrl}
          soCaneta={soCaneta} multiToque={multiToque} aoCaneta={aoCaneta} opcoes={opcoes} aoDesenhar={aoDesenhar} aoNovaForma={aoNovaForma} aoApagarParcial={aoApagarParcial} aoApagarFim={aoApagarFim} />
        <CamadaTexto caixas={caixas} ativa={ferramenta === "nota" || (ferramenta === "texto" && !ehPaginaTexto(pagina))} escala={escala} editandoId={editandoTexto} soCaneta={soCaneta}
          negritoPadrao={negritoTexto} slot={slotTexto} aoTamPadrao={aoTamTexto}
          aoNovo={aoNovoTexto} aoPatch={aoPatchTexto} aoFim={aoFimTexto} aoApagar={aoApagarTexto} aoSelecionar={aoSelecionarTexto} />
        <CamadaFitas elementos={cena.elementos} escala={escala} ferramenta={ferramenta} />
        <CamadaSelecao elementos={cena.elementos} selecionados={selecionados} modo={modoSel} acrescentar={acrescentar} soCaneta={soCaneta} escala={escala} largura={med.largura} altura={med.altura}
          aoSelecionar={aoSelecionarLaco} aoMover={aoMoverSelecao} aoEscalar={aoEscalarSelecao} aoRotacionar={aoRotacionarSelecao} aoOrdenar={aoOrdenarSelecao} aoNivel={aoNivelSelecao}
          aoAgrupar={aoAgrupar} aoDesagrupar={aoDesagrupar} aoFim={aoFimSelecao} aoApagar={aoApagarSelecao} aoEditarTexto={aoEditarTexto} ligar={ligar} area={areaTransf} />
        <CamadaLigacoes elementos={cena.elementos} medida={MEDIDA} escala={escala} ferramenta={ferramenta} largura={med.largura} aoIr={aoSeguir} />
        {regua && <CamadaRegua regua={regua} unidade={unidadeRegua} escala={escala} largura={med.largura} altura={med.altura} aoMudar={aoMudarRegua} aoUnidade={aoUnidadeRegua} />}
        {sobre && escala > 0 && sobre(escala)}
        {ehPaginaTexto(pagina) && <div ref={setSlotAviso} className="caderno-doc-aviso" />}
      </div>
    </section>
  );
}

/** A camada das caixas de texto, por cima do desenho. Só interage quando a
 *  ferramenta de texto está ativa; nas outras, fica só mostrando (sem toque).
 *  Tocar na área vazia abre um campo novo (ou, com um campo aberto, confirma). */
function CamadaTexto({ caixas, ativa, escala, editandoId, soCaneta, negritoPadrao, slot, aoTamPadrao, aoNovo, aoPatch, aoFim, aoApagar, aoSelecionar }: {
  caixas: Texto[]; ativa: boolean; escala: number; editandoId: string; soCaneta: boolean;
  negritoPadrao: boolean; slot: HTMLElement | null; aoTamPadrao: (n: number) => void;
  aoNovo: (x: number, y: number, largura?: number) => void; aoPatch: (id: string, patch: Partial<Texto>) => void;
  aoFim: (id: string) => void; aoApagar: (id: string) => void; aoSelecionar: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Tocar cria uma caixa com a largura padrão; arrastar escolhe a largura da caixa
  // (a altura cresce com o texto). Com "só caneta", arrastar o dedo rola a folha.
  const gesto = useRef<{ id: number; x0: number; y0: number; toque: boolean } | null>(null);
  const [rascunho, setRascunho] = useState<{ x: number; y: number; l: number; a: number } | null>(null);
  const ponto = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / escala, y: (e.clientY - r.top) / escala };
  };
  const descer = (e: React.PointerEvent) => {
    if (e.target !== ref.current || escala <= 0) return; // só no fundo vazio
    if (e.button != null && e.button !== 0) return;
    e.preventDefault(); // não deixa o clique roubar o foco da nova caixa
    const toque = e.pointerType === "touch";
    if (!toque) ref.current.setPointerCapture(e.pointerId);
    const p = ponto(e);
    gesto.current = { id: e.pointerId, x0: p.x, y0: p.y, toque };
  };
  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    const p = ponto(e);
    const dx = p.x - g.x0, dy = p.y - g.y0;
    if (g.toque && soCaneta) { if (Math.hypot(dx, dy) * escala > 12) { gesto.current = null; setRascunho(null); } return; }
    if (Math.hypot(dx, dy) * escala > 12) setRascunho({ x: Math.min(g.x0, p.x), y: Math.min(g.y0, p.y), l: Math.abs(dx), a: Math.abs(dy) });
  };
  const subir = (e: React.PointerEvent) => {
    const g = gesto.current;
    gesto.current = null;
    const r = rascunho;
    setRascunho(null);
    if (!g || g.id !== e.pointerId) return;
    if (r && r.l * escala > 24) aoNovo(r.x, r.y, Math.max(60, r.l));
    else aoNovo(g.x0, g.y0);
  };
  return (
    <div ref={ref} className={ativa ? "caderno-textos ativa" : "caderno-textos"}
      onPointerDown={ativa ? descer : undefined} onPointerMove={ativa ? mover : undefined} onPointerUp={ativa ? subir : undefined}
      onPointerCancel={() => { gesto.current = null; setRascunho(null); }}>
      {caixas.map((tx) => (
        <CaixaTexto key={tx.id} caixa={tx} escala={escala} editando={tx.id === editandoId} ativa={ativa}
          negritoPadrao={negritoPadrao} slot={slot} aoTamPadrao={aoTamPadrao}
          aoPatch={(patch) => aoPatch(tx.id, patch)} aoFim={() => aoFim(tx.id)} aoApagar={() => aoApagar(tx.id)} aoSelecionar={() => aoSelecionar(tx.id)} />
      ))}
      {rascunho && (
        <div className="caderno-texto-rascunho" aria-hidden="true"
          style={{ left: rascunho.x * escala, top: rascunho.y * escala, width: rascunho.l * escala, height: Math.max(rascunho.a, 28) * escala }} />
      )}
    </div>
  );
}

/** Um texto na página. Pronto, é só o texto (sem caixa nem borda). Em edição,
 *  é um campo transparente com a fonte, o tamanho e a cor do próprio texto; os
 *  botões de formatação aparecem na barra de ferramentas. */
function CaixaTexto({ caixa: tx, escala, editando, ativa, negritoPadrao, slot, aoTamPadrao, aoPatch, aoFim, aoApagar, aoSelecionar }: {
  caixa: Texto; escala: number; editando: boolean; ativa: boolean;
  negritoPadrao: boolean; slot: HTMLElement | null; aoTamPadrao: (n: number) => void;
  aoPatch: (patch: Partial<Texto>) => void; aoFim: () => void; aoApagar: () => void; aoSelecionar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const emEdicao = editando && ativa;
  const { em } = tx as { em?: number };
  const depois = useDoTocador((e) => !!em && depoisDoCorte(em, corteAgora(e, [em])));
  // Mede o tamanho real (para a seleção abraçar o texto).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || escala <= 0) return;
    const medir = () => medidasTexto.set(tx.id, { l: el.offsetWidth / escala, a: el.offsetHeight / escala });
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tx.id, escala, emEdicao]);
  const ehNota = !!tx.fundo;
  // A caixa abraça o texto (largura automática), com um limite para quebrar a
  // linha. Em edição, um mínimo para caber o cursor.
  const estiloCaixa: React.CSSProperties = {
    // Centralizado ou à direita: a caixa usa a largura toda (senão o alinhamento não aparece).
    // Em edição, a caixa mostra a largura dela (dá para mudar pela alça da direita).
    left: tx.x * escala, top: tx.y * escala, width: emEdicao || (tx.alinhamento ?? "esquerda") !== "esquerda" ? tx.largura * escala : "max-content",
    maxWidth: tx.largura * escala, minWidth: emEdicao ? Math.max(40, tx.tamanho * escala * 2.5) : undefined,
    ["--caderno-escala" as string]: escala,
    ...(ehNota ? { background: tx.fundo, padding: `${7 * escala}px ${9 * escala}px`, borderRadius: `${5 * escala}px`, boxShadow: "0 2px 8px rgba(0, 0, 0, 0.18)" } : {}),
  };
  const estiloTexto: React.CSSProperties = { color: tx.cor, fontSize: `${tx.tamanho * escala}px`, fontFamily: fonteCss(tx.fonte), textAlign: ALINHAR_CSS[tx.alinhamento ?? "esquerda"] };
  const classeCaixa = `caderno-caixa${ehNota ? " nota" : ""}${depois ? " aula-depois" : ""}`;

  // Alças da caixa em edição: a da direita muda a largura; a do canto move a caixa.
  const arrastar = (tipo: "largura" | "mover") => (e: React.PointerEvent<HTMLSpanElement>) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const caixa = ref.current?.getBoundingClientRect();
    const x0 = e.clientX, y0 = e.clientY, tx0 = tx.x, ty0 = tx.y;
    const mover = (ev: PointerEvent) => {
      if (!caixa || escala <= 0) return;
      if (tipo === "largura") aoPatch({ largura: Math.max(60, Math.min(4000, (ev.clientX - caixa.left) / escala)) });
      else aoPatch({ x: tx0 + (ev.clientX - x0) / escala, y: ty0 + (ev.clientY - y0) / escala });
    };
    const soltar = () => { el.removeEventListener("pointermove", mover); el.removeEventListener("pointerup", soltar); el.removeEventListener("pointercancel", soltar); };
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerup", soltar);
    el.addEventListener("pointercancel", soltar);
  };
  if (emEdicao) {
    return (
      <div ref={ref} data-texto={tx.id} className={`${classeCaixa} editando`} style={estiloCaixa}>
        <span className="caderno-caixa-alca-mover" role="presentation" title={t.texto.mover} onPointerDown={arrastar("mover")}><IconeAlca aria-hidden="true" size="0.9em" /></span>
        <span className="caderno-caixa-alca-largura" role="presentation" title={t.texto.largura} onPointerDown={arrastar("largura")} />
        <CaixaEditor tx={tx} estilo={estiloTexto} slot={slot} negritoPadrao={negritoPadrao} aoTamPadrao={aoTamPadrao} aoPatch={aoPatch} aoFim={aoFim} aoApagar={aoApagar} />
      </div>
    );
  }
  const miolo = textoVazio(tx.texto) ? `<span class="caderno-caixa-vazio">${t.texto.vazio}</span>` : htmlDaCaixa(tx.texto);
  return (
    <div ref={ref} data-texto={tx.id} className={classeCaixa} style={estiloCaixa}
      onPointerDown={ativa ? (e) => { e.stopPropagation(); e.preventDefault(); aoSelecionar(); } : undefined}>
      <div className="caderno-caixa-area" style={estiloTexto} dangerouslySetInnerHTML={{ __html: miolo }} />
    </div>
  );
}

/** O texto em edição: mini-editor (negrito/itálico/sublinhado por trecho). A
 *  formatação (fonte, tamanho, alinhamento, listas, ditado, revisão) vai para a
 *  barra de ferramentas, por um portal. Esc ou Ctrl+Enter confirmam. */
function CaixaEditor({ tx, estilo, slot, negritoPadrao, aoTamPadrao, aoPatch, aoFim, aoApagar }: {
  tx: Texto; estilo: React.CSSProperties; slot: HTMLElement | null; negritoPadrao: boolean; aoTamPadrao: (n: number) => void;
  aoPatch: (patch: Partial<Texto>) => void; aoFim: () => void; aoApagar: () => void;
}) {
  const vazioAoAbrir = useRef(textoVazio(tx.texto));
  const editor = useEditor({
    extensions: extensoesCaixa,
    content: tx.texto || "",
    // Dentro de uma forma, "1. a chegada" é um nome, não o começo de uma lista.
    enableInputRules: !tx.grupo,
    autofocus: "end",
    editorProps: {
      attributes: { class: "caderno-caixa-area", "aria-label": t.texto.campo, spellcheck: "true", lang: "pt-BR" },
      handleKeyDown: (_v, ev) => {
        if (ev.key === "Escape" || (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); aoFim(); return true; }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => aoPatch({ texto: e.getHTML() }),
  });
  // Texto novo com "negrito" ligado na barra: já começa em negrito.
  useEffect(() => {
    if (!editor || !vazioAoAbrir.current || !negritoPadrao) return;
    const id = setTimeout(() => editor.chain().focus("end").setBold().run(), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);
  // Ditado por voz: insere o texto falado no ponto do cursor (só aparece com a
  // transcrição local instalada).
  const ditado = useDitar("", (texto) => editor?.chain().focus().insertContent(texto).run(), true);
  // ✨ Revisão de texto por IA (só aparece com uma IA de revisão configurada).
  const revisar = useReescrever(
    editor?.getText() ?? "",
    (novo) => { if (editor) { editor.chain().focus().setContent(novo.replace(/\n/g, "<br>")).run(); aoPatch({ texto: editor.getHTML() }); } },
    true,
    () => editor?.commands.focus(),
  );
  if (!editor) return null;
  const mudarTam = (d: number) => { const n = Math.min(80, Math.max(12, tx.tamanho + d)); aoPatch({ tamanho: n }); aoTamPadrao(n); };
  // A barra é a mesma do editor completo; aqui só entram as coisas da caixa: o
  // tamanho base da letra da caixa, o fundo da nota, o ditado, a IA, apagar e "Pronto".
  const controles = (
    <TiraTexto editor={editor} tamanhoCss={(n) => `calc(${(n / 0.75).toFixed(2)}px * var(--caderno-escala, 1))`}
      extra={(
        <>
          <span className="cad-tira-fio" aria-hidden="true" />
          <BotaoCad className="so-largo" nome={t.texto.diminuirCaixa} aoTocar={() => mudarTam(-2)}><span className="cad-tira-a">A<small>−</small></span></BotaoCad>
          <BotaoCad className="so-largo" nome={t.texto.aumentarCaixa} aoTocar={() => mudarTam(2)}><span className="cad-tira-a maior">A<small>+</small></span></BotaoCad>
          <span className="visualmente-oculto" aria-live="polite">{t.texto.tamanhoAtual(tx.tamanho)}</span>
          {ditado.botao && <span className="caderno-fmt-ditado">{ditado.botao}</span>}
          {tx.fundo && (
            <BotaoCad nome={t.texto.fundo} aoTocar={() => aoPatch({ fundo: FUNDOS_NOTA[(FUNDOS_NOTA.indexOf(tx.fundo!) + 1) % FUNDOS_NOTA.length] })}>
              <span className="caderno-fmt-fundo" style={{ background: tx.fundo }} aria-hidden="true" />
            </BotaoCad>
          )}
          {revisar.botao}
          <BotaoCad desenho="lixeira" nome={t.texto.apagar} aoTocar={aoApagar} />
          <button type="button" className="cad-tira-pronto" onMouseDown={(e) => e.preventDefault()} onClick={aoFim}>{t.texto.pronto}</button>
        </>
      )} />
  );
  return (
    <>
      {slot && createPortal(controles, slot)}
      <div style={estilo} className="caderno-caixa-editor"><EditorContent editor={editor} /></div>
      {ditado.situacao}
      {revisar.janelas}
    </>
  );
}

/** A camada da seleção, por cima de tudo. Dois jeitos de selecionar:
 *  - cursor ("selecao"): tocar num objeto seleciona; arrastar na área vazia faz
 *    um retângulo e seleciona o que fica inteiro dentro;
 *  - laço ("laco"): contorna à mão livre o que quer selecionar.
 *  Com Shift (ou "acrescentar" ligado), cada toque soma ou tira da seleção.
 *  Selecionado: arrastar move, os cantos redimensionam, a alça de cima gira. */
interface LigarCaixas { nova: (ids: string[], lado: LadoCaixa, ponto?: { x: number; y: number }) => void; com: (ids: string[], alvo: string) => void }

function CamadaSelecao({ elementos, selecionados, modo, acrescentar, soCaneta, escala, largura, altura, aoSelecionar, aoMover, aoEscalar, aoRotacionar, aoOrdenar, aoNivel, aoAgrupar, aoDesagrupar, aoFim, aoApagar, aoEditarTexto, ligar, area }: {
  elementos: Elemento[]; selecionados: string[]; modo: "laco" | "selecao" | null; acrescentar: boolean; escala: number; largura: number; altura: number;
  /** Com "só caneta", o dedo arrasta a folha e não seleciona. */
  soCaneta: boolean;
  aoSelecionar: (ids: string[]) => void; aoMover: (ids: string[], dx: number, dy: number) => void;
  aoEscalar: (ids: string[], ax: number, ay: number, fator: number) => void;
  aoRotacionar: (ids: string[], ax: number, ay: number, graus: number) => void; aoOrdenar: (frente: boolean) => void;
  aoNivel: (frente: boolean) => void; aoAgrupar: () => void; aoDesagrupar: () => void;
  aoFim: () => void; aoApagar: () => void; aoEditarTexto: (id: string) => void; area: AcoesArea; ligar?: LigarCaixas;
}) {
  const ref = useRef<SVGSVGElement>(null);
  // Segurar o dedo (ou a caneta, ou o mouse) num lugar vazio: aparece "Colar" ali.
  const [menuColar, setMenuColar] = useState<Ponto2 | null>(null);
  const segurar = useRef<{ t: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const pararSegurar = () => { if (segurar.current) { clearTimeout(segurar.current.t); segurar.current = null; } };
  useEffect(() => () => pararSegurar(), []);
  useEffect(() => { if (modo === null) setMenuColar(null); }, [modo]);
  const [laco, setLacoEstado] = useState<Ponto2[] | null>(null);
  const [retangulo, setRetanguloEstado] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  // Espelhos em ref: o fim do gesto lê daqui (sem chamar o pai de dentro de um setState).
  const lacoRef = useRef<Ponto2[] | null>(null);
  const retRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const setLaco = (l: Ponto2[] | null) => { lacoRef.current = l; setLacoEstado(l); };
  const setRetangulo = (r: { x0: number; y0: number; x1: number; y1: number } | null) => { retRef.current = r; setRetanguloEstado(r); };
  const gesto = useRef<{ modo: "laco" | "retangulo" | "mover" | "escala" | "girar"; ids: string[]; somar: boolean; ax: number; ay: number; ux: number; uy: number; d0: number; fAplic: number } | null>(null);
  const ultimoToque = useRef<{ id: string; t: number } | null>(null);
  const ativa = modo !== null;

  const sel = elementos.filter((e) => selecionados.includes(e.id));
  const limReal = limitesDe(sel, MEDIDA.altura, MEDIDA.largura);
  // Uma folguinha em volta, para a borda tracejada não encostar no objeto.
  const folga = escala ? 5 / escala : 5;
  const lim = limReal ? { x: limReal.x - folga, y: limReal.y - folga, largura: limReal.largura + folga * 2, altura: limReal.altura + folga * 2 } : null;
  const centro: Ponto2 | null = lim ? [lim.x + lim.largura / 2, lim.y + lim.altura / 2] : null;
  // Texto não gira, e caixa selecionada no quadro mostra as bolinhas no lugar da alça de girar.
  const caixa = ligar ? caixaDe(elementos, selecionados) : null;
  const pGirar: Ponto2 | null = lim && !caixa && !sel.every((e) => e.tipo === "texto") ? [lim.x + lim.largura / 2, lim.y - (escala ? 34 / escala : 34)] : null;

  const pt = (e: React.PointerEvent): Ponto2 => {
    const r = ref.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * largura, ((e.clientY - r.top) / r.height) * altura];
  };
  const raioAlca = escala ? 11 / escala : 11;
  const tolToque = escala ? 10 / escala : 10;
  const cantos = (): Ponto2[] => (lim ? [[lim.x, lim.y], [lim.x + lim.largura, lim.y], [lim.x + lim.largura, lim.y + lim.altura], [lim.x, lim.y + lim.altura]] : []);
  const dentroDaSelecao = (x: number, y: number) => !!lim && x >= lim.x && x <= lim.x + lim.largura && y >= lim.y && y <= lim.y + lim.altura;
  const comGrupo = (ids: string[]) => expandirGrupos(elementos, ids);
  const unir = (a: string[], b: string[]) => [...a, ...b.filter((id) => !a.includes(id))];
  const novoGesto = (modoG: "laco" | "retangulo" | "mover" | "escala" | "girar", x: number, y: number, extra: Partial<NonNullable<typeof gesto.current>> = {}) => {
    gesto.current = { modo: modoG, ids: selecionados, somar: false, ax: 0, ay: 0, ux: x, uy: y, d0: 0, fAplic: 1, ...extra };
  };

  const inicio = (e: React.PointerEvent) => {
    if (e.button != null && e.button !== 0) return;
    if (soCaneta && e.pointerType === "touch") return;
    e.preventDefault();
    ref.current?.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    setMenuColar(null);
    pararSegurar();
    const somar = acrescentar || e.shiftKey;
    if (!somar && selecionados.length) {
      // Perto da alça de girar? Começa a rotação em torno do centro.
      if (pGirar && centro && (x - pGirar[0]) ** 2 + (y - pGirar[1]) ** 2 <= (raioAlca * 1.6) ** 2) {
        novoGesto("girar", x, y, { ax: centro[0], ay: centro[1], d0: Math.atan2(y - centro[1], x - centro[0]), fAplic: 0 });
        return;
      }
      // Perto de um canto? Então redimensiona em torno do canto oposto.
      const cs = cantos();
      for (let i = 0; i < cs.length; i++) {
        if ((x - cs[i][0]) ** 2 + (y - cs[i][1]) ** 2 <= (raioAlca * 1.5) ** 2) {
          const op = cs[(i + 2) % 4];
          novoGesto("escala", x, y, { ax: op[0], ay: op[1], d0: Math.hypot(x - op[0], y - op[1]) || 1 });
          return;
        }
      }
    }
    if (modo === "selecao") {
      const obj = objetoNoPonto(elementos, x, y, tolToque, MEDIDA);
      if (obj) {
        // Toque duplo num texto ou numa forma fechada: abre para escrever.
        const agora = Date.now();
        if (escrevivel(obj) && !somar && ultimoToque.current?.id === obj.id && agora - ultimoToque.current.t < 450) {
          ultimoToque.current = null;
          gesto.current = null;
          aoEditarTexto(obj.id);
          return;
        }
        ultimoToque.current = { id: obj.id, t: agora };
        const doObj = comGrupo([obj.id]);
        if (somar) {
          // Soma ou tira da seleção (com o grupo inteiro).
          aoSelecionar(selecionados.includes(obj.id) ? selecionados.filter((id) => !doObj.includes(id)) : unir(selecionados, doObj));
          gesto.current = null;
          return;
        }
        const ids = selecionados.includes(obj.id) ? selecionados : doObj;
        if (!selecionados.includes(obj.id)) aoSelecionar(ids);
        novoGesto("mover", x, y, { ids }); // já dá para arrastar no mesmo toque
        return;
      }
      if (!somar && dentroDaSelecao(x, y)) { novoGesto("mover", x, y); return; }
      novoGesto("retangulo", x, y, { somar });
      setRetangulo({ x0: x, y0: y, x1: x, y1: y });
      comecarSegurar(x, y);
      return;
    }
    // Rodeando à mão: caixa, forma e imagem se pegam e já se movem no mesmo toque; dentro da
    // seleção move; senão, começa um laço novo.
    const pega = somar ? undefined : objetoParaPegar(elementos, x, y, tolToque, MEDIDA, largura * altura);
    if (pega && escrevivel(pega)) {
      const agora = Date.now();
      if (ultimoToque.current?.id === pega.id && agora - ultimoToque.current.t < 450) { ultimoToque.current = null; gesto.current = null; aoEditarTexto(pega.id); return; }
      ultimoToque.current = { id: pega.id, t: agora };
    }
    if (!somar && dentroDaSelecao(x, y)) novoGesto("mover", x, y);
    else if (pega) {
      const ids = comGrupo([pega.id]);
      aoSelecionar(ids);
      novoGesto("mover", x, y, { ids });
    } else {
      novoGesto("laco", x, y, { somar });
      setLaco([[x, y]]);
      comecarSegurar(x, y);
    }
  };
  function comecarSegurar(x: number, y: number) {
    segurar.current = {
      x, y,
      t: setTimeout(() => {
        segurar.current = null;
        gesto.current = null;
        setLaco(null); setRetangulo(null);
        setMenuColar([x, y]);
      }, 550),
    };
  }
  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const [x, y] = pt(e);
    if (segurar.current && Math.hypot(x - segurar.current.x, y - segurar.current.y) > tolToque) pararSegurar();
    if (g.modo === "laco") { const l = lacoRef.current; if (l) setLaco([...l, [x, y]]); }
    else if (g.modo === "retangulo") { const r = retRef.current; if (r) setRetangulo({ ...r, x1: x, y1: y }); }
    else if (g.modo === "mover") { aoMover(g.ids, x - g.ux, y - g.uy); g.ux = x; g.uy = y; }
    else if (g.modo === "girar") {
      const ang = Math.atan2(y - g.ay, x - g.ax);
      aoRotacionar(g.ids, g.ax, g.ay, ((ang - g.d0) * 180) / Math.PI);
      g.d0 = ang;
    } else {
      const fTotal = Math.max(0.1, Math.hypot(x - g.ax, y - g.ay) / g.d0);
      aoEscalar(g.ids, g.ax, g.ay, fTotal / g.fAplic);
      g.fAplic = fTotal;
    }
  };
  const fim = () => {
    pararSegurar();
    const g = gesto.current;
    gesto.current = null;
    if (!g) return;
    if (g.modo === "retangulo") {
      const r = retRef.current;
      setRetangulo(null);
      if (r) {
        const x = Math.min(r.x0, r.x1), y = Math.min(r.y0, r.y1), w = Math.abs(r.x1 - r.x0), h = Math.abs(r.y1 - r.y0);
        if (w < tolToque / 2 && h < tolToque / 2) aoSelecionar(g.somar ? selecionados : []); // toque no vazio: solta
        else {
          const ids = comGrupo(idsNoRetangulo(elementos, { x, y, largura: w, altura: h }, MEDIDA));
          aoSelecionar(g.somar ? unir(selecionados, ids) : ids);
        }
      }
    } else if (g.modo === "laco") {
      const l = lacoRef.current;
      setLaco(null);
      {
        let ids: string[] = [];
        if (l && l.length >= 3) {
          ids = elementos.filter((el) => elementoDentro(el, l, MEDIDA.altura, MEDIDA.largura)).map((el) => el.id);
          // Nada ficou inteiro dentro: "pega" o objeto sob o centro do laço
          // (útil para imagens grandes, difíceis de contornar inteiras).
          if (!ids.length) {
            const cx = l.reduce((s, p) => s + p[0], 0) / l.length;
            const cy = l.reduce((s, p) => s + p[1], 0) / l.length;
            const sob = objetoNoPonto(elementos, cx, cy, tolToque, MEDIDA);
            if (sob) ids = [sob.id];
          }
        } else {
          // Toque simples: seleciona o objeto que está embaixo do dedo.
          const tap = l && l.length ? l[l.length - 1] : null;
          const sob = tap ? objetoNoPonto(elementos, tap[0], tap[1], tolToque, MEDIDA) : undefined;
          if (sob) ids = [sob.id];
        }
        ids = comGrupo(ids);
        aoSelecionar(g.somar ? unir(selecionados, ids) : ids);
      }
    } else {
      aoFim();
    }
  };

  const dLaco = laco && laco.length ? `M ${laco.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z` : "";
  // Botões da seleção: embaixo da caixa (ou em cima, se não couber).
  // A barra da seleção flutua por cima de tudo (fixa na tela), para não ser cortada
  // pela borda da folha nem ficar atrás da página seguinte. Acompanha a rolagem.
  const [, rolou] = useState(0);
  useEffect(() => {
    if (!ativa || !selecionados.length) return;
    const f = () => rolou((n) => n + 1);
    window.addEventListener("scroll", f, true);
    window.addEventListener("resize", f);
    return () => { window.removeEventListener("scroll", f, true); window.removeEventListener("resize", f); };
  }, [ativa, selecionados.length]);
  // Caixa de texto que acabou de entrar: só depois de desenhada dá para medir o tamanho de verdade.
  useEffect(() => {
    if (!ativa || !selecionados.length) return;
    const q = requestAnimationFrame(() => rolou((n) => n + 1));
    return () => cancelAnimationFrame(q);
  }, [ativa, selecionados]);
  let ancora: AncoraSelecao | null = null;
  const caixaTela = ref.current?.getBoundingClientRect();
  if (ativa && lim && escala && caixaTela) ancora = { meio: caixaTela.left + (lim.x + lim.largura / 2) * escala, cima: caixaTela.top + lim.y * escala, baixo: caixaTela.top + (lim.y + lim.altura) * escala };
  if (ancora && caixa) ancora = { ...ancora, baixo: ancora.baixo + 34 }; // as bolinhas ficam entre a caixa e a barrinha
  const podeAgrupar = selecionados.length > 1 && new Set(sel.map((e) => e.grupo ?? e.id)).size > 1;
  const podeDesagrupar = temGrupo(elementos, selecionados);
  return (
    <div className={ativa ? "caderno-selecao ativa" : "caderno-selecao"}>
      <svg ref={ref} className="caderno-selecao-svg" viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none"
        onPointerDown={ativa ? inicio : undefined} onPointerMove={ativa ? mover : undefined} onPointerUp={ativa ? fim : undefined} onPointerCancel={ativa ? fim : undefined}>
        {laco && <path d={dLaco} className="caderno-laco" vectorEffect="non-scaling-stroke" />}
        {retangulo && (
          <rect x={Math.min(retangulo.x0, retangulo.x1)} y={Math.min(retangulo.y0, retangulo.y1)} width={Math.abs(retangulo.x1 - retangulo.x0)} height={Math.abs(retangulo.y1 - retangulo.y0)} className="caderno-laco" vectorEffect="non-scaling-stroke" />
        )}
        {lim && ativa && (
          <>
            <rect x={lim.x} y={lim.y} width={lim.largura} height={lim.altura} className="caderno-sel-caixa" vectorEffect="non-scaling-stroke" />
            {cantos().map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={raioAlca} className="caderno-sel-alca" vectorEffect="non-scaling-stroke" />)}
            {pGirar && (
              <>
                <line x1={lim.x + lim.largura / 2} y1={lim.y} x2={pGirar[0]} y2={pGirar[1]} className="caderno-sel-haste" vectorEffect="non-scaling-stroke" />
                <circle cx={pGirar[0]} cy={pGirar[1]} r={raioAlca} className="caderno-sel-girar" vectorEffect="non-scaling-stroke" />
              </>
            )}
          </>
        )}
      </svg>
      {caixa && lim && ativa && escala > 0 && ligar && (
        <Bolinhas lim={lim} escala={escala} ponto={pt} alvo={(x, y) => objetoNoPonto(elementos.filter((e) => !selecionados.includes(e.id) && !(e.tipo === "forma" && !FECHADAS.has(e.forma)) && e.tipo !== "traco"), x, y, tolToque, MEDIDA)}
          aoNova={(lado, p) => ligar.nova(selecionados, lado, p)} aoLigar={(id) => ligar.com(selecionados, id)} />
      )}
      {ancora && createPortal(
        <BarraSelecao ancora={ancora} area={area} somando={acrescentar} aoApagar={aoApagar}
          ordem={{ tudo: aoOrdenar, nivel: aoNivel, agrupar: podeAgrupar ? aoAgrupar : null, desagrupar: podeDesagrupar ? aoDesagrupar : null }} />, document.body)}
      {menuColar && ativa && escala > 0 && (
        <div className="caderno-sel-acoes" role="toolbar" aria-label={t.selecao.acoes}
          style={{ left: Math.min(Math.max(menuColar[0] * escala, 60), largura * escala - 60), top: Math.max(4, menuColar[1] * escala - 52) }}>
          <button type="button" className="botao-texto-pequeno" onClick={() => { setMenuColar(null); area.colar(); }}>{t.selecao.colar}</button>
        </div>
      )}
    </div>
  );
}

/** Dá para escrever dentro: caixa de texto ou forma fechada. */
const escrevivel = (e: Elemento) => e.tipo === "texto" || (e.tipo === "forma" && FECHADAS.has(e.forma));

/** As quatro bolinhas em volta da caixa: tocar cria a próxima já ligada; arrastar até outra
 *  coisa liga as duas, e soltar no vazio cria a caixa ali. */
function Bolinhas({ lim, escala, ponto, alvo, aoNova, aoLigar }: {
  lim: { x: number; y: number; largura: number; altura: number }; escala: number; ponto: (e: React.PointerEvent) => Ponto2; alvo: (x: number, y: number) => Elemento | undefined;
  aoNova: (lado: LadoCaixa, p?: { x: number; y: number }) => void; aoLigar: (id: string) => void;
}) {
  const [fio, setFio] = useState<{ de: Ponto2; ate: Ponto2; em: string } | null>(null);
  const puxa = useRef<{ x: number; y: number; andou: boolean } | null>(null);
  const F = 22; // metade da área de toque: ela começa na borda da caixa e vai para fora
  const lugar: Record<LadoCaixa, Ponto2> = {
    cima: [(lim.x + lim.largura / 2) * escala, lim.y * escala - F], baixo: [(lim.x + lim.largura / 2) * escala, (lim.y + lim.altura) * escala + F],
    esquerda: [lim.x * escala - F, (lim.y + lim.altura / 2) * escala], direita: [(lim.x + lim.largura) * escala + F, (lim.y + lim.altura / 2) * escala],
  };
  const la = fio?.em ? alvo(fio.ate[0], fio.ate[1]) : undefined, limAlvo = la ? limitesDoElemento(la, MEDIDA) : null;
  return (
    <>
      {fio && (
        <svg className="cad-fio" aria-hidden="true">
          <line x1={fio.de[0]} y1={fio.de[1]} x2={fio.ate[0] * escala} y2={fio.ate[1] * escala} />
          {limAlvo && <rect x={limAlvo.x * escala - 5} y={limAlvo.y * escala - 5} width={limAlvo.largura * escala + 10} height={limAlvo.altura * escala + 10} rx={6} />}
        </svg>
      )}
      {LADOS_CAIXA.map((lado) => (
        <button key={lado} type="button" className="cad-bolinha" style={{ left: lugar[lado][0], top: lugar[lado][1] }} aria-label={tm.selecao.novaCaixa[lado]} title={tm.selecao.novaCaixa[lado]}
          onPointerDown={(e) => { if (e.button) return; e.stopPropagation(); puxa.current = { x: e.clientX, y: e.clientY, andou: false }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ok */ } }}
          onPointerMove={(e) => {
            const g = puxa.current;
            if (!g) return;
            if (!g.andou && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 10) return;
            g.andou = true;
            const p = ponto(e);
            setFio({ de: lugar[lado], ate: p, em: alvo(p[0], p[1])?.id ?? "" });
          }}
          onPointerUp={(e) => {
            const g = puxa.current;
            setFio(null);
            if (!g?.andou) return; // foi só um toque: o clique cuida
            const p = ponto(e), a = alvo(p[0], p[1]);
            const dentro = p[0] > lim.x && p[0] < lim.x + lim.largura && p[1] > lim.y && p[1] < lim.y + lim.altura;
            if (a) aoLigar(a.id); else if (!dentro) aoNova(lado, { x: p[0], y: p[1] }); // de volta em cima da caixa: desistiu
          }}
          onPointerCancel={() => { puxa.current = null; setFio(null); }}
          onClick={() => { const g = puxa.current; puxa.current = null; if (!g?.andou) aoNova(lado); }}>
          <span aria-hidden="true" />
        </button>
      ))}
    </>
  );
}

/** Ângulo da régua como a pessoa lê (0° deitada, 90° em pé, sentido anti-horário). */
const grausDaRegua = (r: Regua) => {
  const g = Math.round((-Math.atan2(r.y2 - r.y1, r.x2 - r.x1) * 180) / Math.PI);
  return ((g % 360) + 360) % 360;
};
/** Gira a régua para `graus`, em torno do meio, mantendo o comprimento. */
function reguaNoAngulo(r: Regua, graus: number): Regua {
  const mx = (r.x1 + r.x2) / 2, my = (r.y1 + r.y2) / 2;
  const meio = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) / 2;
  const a = (-graus * Math.PI) / 180;
  return { ...r, x1: mx - Math.cos(a) * meio, y1: my - Math.sin(a) * meio, x2: mx + Math.cos(a) * meio, y2: my + Math.sin(a) * meio };
}

/** A régua: uma guia translúcida com traços e números (em cm ou mm) que a
 *  pessoa arrasta e gira. Desenhar perto da borda de cima faz o traço sair reto
 *  (o encaixe fica na SuperficieDesenho). Mostra o ângulo, que também dá para
 *  digitar; ao girar pelas pontas, gruda de 15° em 15°. */
function CamadaRegua({ regua, unidade, escala, largura, altura, aoMudar, aoUnidade }: {
  regua: Regua; unidade: UnidadeRegua; escala: number; largura: number; altura: number; aoMudar: (r: Regua) => void; aoUnidade: (u: UnidadeRegua) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const gesto = useRef<{ modo: "mover" | "a" | "b"; ux: number; uy: number } | null>(null);
  const [rascunho, setRascunho] = useState<string | null>(null);
  const pt = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * largura, ((e.clientY - r.top) / r.height) * altura];
  };
  const inicio = (modo: "mover" | "a" | "b") => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    ref.current?.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    gesto.current = { modo, ux: x, uy: y };
  };
  // Gira pela ponta, grudando nos múltiplos de 15° (0°, 45°, 90°…) quando perto.
  const pontaComIma = (fx: number, fy: number, x: number, y: number): [number, number] => {
    const ang = Math.atan2(y - fy, x - fx), comp = Math.hypot(x - fx, y - fy);
    const passo = Math.PI / 12;
    const perto = Math.round(ang / passo) * passo;
    if (Math.abs(ang - perto) > (2 * Math.PI) / 180) return [x, y];
    return [fx + Math.cos(perto) * comp, fy + Math.sin(perto) * comp];
  };
  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const [x, y] = pt(e);
    if (g.modo === "mover") { const dx = x - g.ux, dy = y - g.uy; aoMudar({ ...regua, x1: regua.x1 + dx, y1: regua.y1 + dy, x2: regua.x2 + dx, y2: regua.y2 + dy }); g.ux = x; g.uy = y; }
    else if (g.modo === "a") { const [nx, ny] = pontaComIma(regua.x2, regua.y2, x, y); aoMudar({ ...regua, x1: nx, y1: ny }); }
    else { const [nx, ny] = pontaComIma(regua.x1, regua.y1, x, y); aoMudar({ ...regua, x2: nx, y2: ny }); }
  };
  const fim = () => { gesto.current = null; };
  const raio = escala ? 12 / escala : 12;

  // Geometria: comprimento, ângulo e corpo da régua (uma faixa de largura L).
  const dx = regua.x2 - regua.x1, dy = regua.y2 - regua.y1;
  const comp = Math.hypot(dx, dy) || 1;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const L = 58; // largura da faixa (px de referência)
  const op = regua.op ?? 0.5;
  const graus = grausDaRegua(regua);
  // Traços: a cada 1 mm um risco curtinho, a cada 0,5 cm médio, a cada 1 cm
  // longo + número (em cm ou em mm). Fica igual a uma régua de verdade.
  const passoMm = PX_CM / 10;
  const marcas: React.ReactNode[] = [];
  for (let i = 0, x = 0; x <= comp + 0.1; i++, x = i * passoMm) {
    const cm = i % 10 === 0, meio = i % 5 === 0;
    const h = cm ? 17 : meio ? 11 : 6;
    marcas.push(<line key={`m${i}`} x1={x} y1={0} x2={x} y2={h} className="caderno-regua-traco" vectorEffect="non-scaling-stroke" />);
    if (cm && i > 0) marcas.push(<text key={`t${i}`} x={x} y={30} className="caderno-regua-num" textAnchor="middle">{unidade === "mm" ? i : i / 10}</text>);
  }

  // Posição dos controles: meio da régua, deslocado para o lado do corpo.
  const mx = (regua.x1 + regua.x2) / 2, my = (regua.y1 + regua.y2) / 2;
  const nx = -dy / comp, ny = dx / comp; // perpendicular (lado do corpo)
  const cx = (mx + nx * (L + 22)) * escala, cy = (my + ny * (L + 22)) * escala;
  const confirmarAngulo = () => {
    if (rascunho === null) return;
    const n = Number(rascunho.replace(",", "."));
    if (rascunho.trim() !== "" && Number.isFinite(n)) aoMudar(reguaNoAngulo(regua, ((n % 360) + 360) % 360));
    setRascunho(null);
  };

  return (
    <div className="caderno-regua-camada">
      <svg ref={ref} className="caderno-regua-svg" viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none"
        onPointerMove={mover} onPointerUp={fim} onPointerCancel={fim}>
        <g transform={`translate(${regua.x1} ${regua.y1}) rotate(${ang})`}>
          <rect x={0} y={0} width={comp} height={L} className="caderno-regua-corpo" fillOpacity={op} onPointerDown={inicio("mover")} />
          <g className="caderno-regua-marcas" style={{ opacity: Math.min(1, op + 0.35) }}>{marcas}</g>
          <line x1={0} y1={0} x2={comp} y2={0} className="caderno-regua-linha" vectorEffect="non-scaling-stroke" />
        </g>
        <circle cx={regua.x1} cy={regua.y1} r={raio} className="caderno-regua-alca" vectorEffect="non-scaling-stroke" onPointerDown={inicio("a")} />
        <circle cx={regua.x2} cy={regua.y2} r={raio} className="caderno-regua-alca" vectorEffect="non-scaling-stroke" onPointerDown={inicio("b")} />
      </svg>
      <div className="caderno-regua-opac" style={{ left: cx, top: cy }}>
        <label className="caderno-regua-angulo" title={t.regua.angulo}>
          <input type="text" inputMode="numeric" value={rascunho ?? String(graus)} aria-label={t.regua.angulo}
            onChange={(e) => setRascunho(e.target.value.replace(/[^\d.,-]/g, "").slice(0, 6))}
            onBlur={confirmarAngulo}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); confirmarAngulo(); }
              else if (e.key === "Escape") setRascunho(null);
              else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); aoMudar(reguaNoAngulo(regua, graus + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 15 : 1))); }
            }} />
          <span aria-hidden="true">°</span>
        </label>
        <button type="button" className="caderno-regua-unidade" onClick={() => aoUnidade(unidade === "cm" ? "mm" : "cm")} aria-label={t.regua.trocarUnidade(t.regua.unidades[unidade])} title={t.regua.trocarUnidade(t.regua.unidades[unidade])}>{unidade}</button>
        <Ruler aria-hidden="true" size="0.9em" />
        <input type="range" min={0.15} max={0.85} step={0.05} value={op} aria-label={t.regua.opacidade} title={t.regua.opacidade}
          onChange={(e) => aoMudar({ ...regua, op: Number(e.target.value) })} />
      </div>
    </div>
  );
}

/** A camada onde a pessoa escreve/desenha, por cima da folha. */
/** Desenha um traço com as camadas do motor (pincel redondo, giz, spray,
 *  aquarela, lápis...). A opacidade do traço vale para o grupo inteiro: assim
 *  as camadas de um traço se combinam, e traços diferentes se acumulam. */
const TracoSvg = memo(function TracoSvg({ traco }: { traco: Traco }) {
  const camadas = desenhoDeTraco(traco);
  const op = traco.opacidade ?? FERRAMENTAS[traco.ferramenta]?.opacidade ?? 1;
  if (camadas.length === 1 && camadas[0].modo === "preencher" && !camadas[0].parImpar && camadas[0].opacidade === 1) {
    return <path d={camadas[0].d} fill={traco.cor} opacity={op} />;
  }
  return (
    <g opacity={op}>
      {camadas.map((c, i) => (c.modo === "preencher"
        ? <path key={i} d={c.d} fill={traco.cor} fillRule={c.parImpar ? "evenodd" : undefined} opacity={c.opacidade} />
        : <path key={i} d={c.d} fill="none" stroke={traco.cor} strokeWidth={c.largura} strokeLinecap="round" strokeLinejoin="round" opacity={c.opacidade} />))}
    </g>
  );
});

function SuperficieDesenho({ perto, cena, ferramenta, cor, ajuste, modeloPincel, forma, regua, largura, altura, imagemUrl, soCaneta, multiToque, aoCaneta, opcoes, aoDesenhar, aoNovaForma, aoApagarParcial, aoApagarFim }: {
  /** Longe da tela, os traços não são desenhados. */
  perto: boolean;
  cena: Cena; ferramenta: FerramentaUI; cor: string; ajuste: AjusteTraco; modeloPincel: ModeloPincel; forma: AjusteForma; regua: Regua | null; largura: number; altura: number;
  imagemUrl: (id: string) => string | undefined;
  /** "Escrever só com a caneta": o dedo nunca risca (só caneta e mouse). */
  soCaneta: boolean;
  /** Dois dedos ou mais na tela (pinça): ninguém desenha. */
  multiToque: React.RefObject<boolean>;
  aoCaneta: () => void;
  opcoes: OpcoesCaderno;
  aoDesenhar: (t: Traco) => void; aoNovaForma: (f: Forma) => void;
  aoApagarParcial: (x: number, y: number, raio: number) => void; aoApagarFim: () => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [vivo, setVivoEstado] = useState<Traco | null>(null);
  const [formaViva, setFormaVivaEstado] = useState<Forma | null>(null);
  // Espelhos em ref: o fim do gesto lê daqui (sem chamar o pai de dentro de um setState).
  const vivoRef = useRef<Traco | null>(null);
  const formaRef = useRef<Forma | null>(null);
  const setVivo = (v: Traco | null) => { vivoRef.current = v; setVivoEstado(v); };
  const setFormaViva = (f: Forma | null) => { formaRef.current = f; setFormaVivaEstado(f); };
  const [apagador, setApagador] = useState<{ x: number; y: number } | null>(null);
  const desenhando = useRef(false);
  const apagouAlgo = useRef(false);
  const naRegua = useRef(false);
  const comCaneta = useRef(false);
  const pressaoAnterior = useRef(0.5);
  const toques = useRef(new Set<number>());
  const raioApagador = Math.max(4, ajuste.tamanho / 2);
  const comRegua = (p: Ponto) => (naRegua.current && regua ? { ...p, ...projetarNaRegua(p.x, p.y, regua) } : p);
  const ehSeta = ferramenta === "seta";
  const ehLaser = ferramenta === "laser";
  // Laser: o traço some sozinho (não fica na página nem no desfazer).
  const [rastros, setRastros] = useState<Traco[]>([]);
  const timersLaser = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timersLaser.current.forEach(clearTimeout), []);
  // "Desenhar e segurar": parado no fim por um instante, o traço vira forma.
  const seguraTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ultimoPonto = useRef<{ x: number; y: number } | null>(null);
  const [formaSegurada, setFormaSeguradaEstado] = useState<Forma | null>(null);
  const formaSeguradaRef = useRef<Forma | null>(null);
  const setFormaSegurada = (f: Forma | null) => { formaSeguradaRef.current = f; setFormaSeguradaEstado(f); };
  const podeVirarForma = opcoes.segurarForma && (ferramenta === "caneta" || ferramenta === "lapis");
  const armarSegurar = () => {
    clearTimeout(seguraTimer.current);
    if (!podeVirarForma || formaSeguradaRef.current) return;
    seguraTimer.current = setTimeout(() => {
      descarregar();
      const v = vivoRef.current;
      if (!desenhando.current || !v) return;
      const r = reconhecerForma(v.pontos.map((p) => [p.x, p.y] as Ponto2));
      if (!r) return;
      setFormaSegurada({ tipo: "forma", id: crypto.randomUUID(), forma: r.forma, x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2, cor: v.cor, espessura: Math.max(1.5, v.espessura) });
    }, 550);
  };
  const comFita = ferramenta === "fita";
  const ehForma = ferramenta === "forma" || ehSeta || comFita;

  // Posição da folha na tela, medida no começo do traço (medir a cada ponto
  // pesava no iPad; durante o traço a folha não se mexe).
  const caixaFolha = useRef<DOMRect | null>(null);
  // Pontos que chegaram desde o último quadro: o traço vivo é redesenhado uma vez
  // por quadro de tela, não a cada evento (no iPad chegam 240 por segundo).
  const pendentes = useRef<Ponto[]>([]);
  const quadro = useRef(0);
  const descarregar = () => {
    if (quadro.current) { cancelAnimationFrame(quadro.current); quadro.current = 0; }
    const v = vivoRef.current;
    if (v && pendentes.current.length) { const novo = { ...v, pontos: v.pontos.concat(pendentes.current) }; pendentes.current = []; setVivo(novo); }
    else pendentes.current = [];
  };
  useEffect(() => () => cancelAnimationFrame(quadro.current), []);
  // Ponto em px de referência, com a pressão. Só a caneta tem pressão de
  // verdade (Apple Pencil: 0..1); mouse (0,5 fixo) e dedo (0 ou 1) ficam com
  // espessura fixa. A pressão é suavizada entre pontos, para não "tremer".
  const ponto = (e: { clientX: number; clientY: number; pressure: number }): Ponto => {
    const r = caixaFolha.current ?? ref.current!.getBoundingClientRect();
    let p = 0.5;
    if (comCaneta.current) {
      const bruta = e.pressure > 0 ? e.pressure : pressaoAnterior.current;
      p = pressaoAnterior.current + (bruta - pressaoAnterior.current) * 0.35;
      pressaoAnterior.current = p;
    }
    return { x: ((e.clientX - r.left) / r.width) * largura, y: ((e.clientY - r.top) / r.height) * altura, p };
  };
  // A Apple Pencil no Safari também gera "toques": cancelar o toque dela segura a
  // página parada e evita a lupa e o menu do sistema enquanto escreve.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const segurar = (ev: TouchEvent) => {
      if ([...ev.changedTouches].some((tq) => (tq as Touch & { touchType?: string }).touchType === "stylus")) ev.preventDefault();
    };
    el.addEventListener("touchstart", segurar, { passive: false });
    el.addEventListener("touchmove", segurar, { passive: false });
    return () => { el.removeEventListener("touchstart", segurar); el.removeEventListener("touchmove", segurar); };
  }, []);

  // Desiste do que está sendo desenhado (ex.: entrou o segundo dedo da pinça).
  const cancelar = () => {
    if (!desenhando.current) return;
    desenhando.current = false;
    naRegua.current = false;
    pendentes.current = [];
    if (quadro.current) { cancelAnimationFrame(quadro.current); quadro.current = 0; }
    clearTimeout(seguraTimer.current);
    setFormaSegurada(null);
    setVivo(null);
    setFormaViva(null);
    if (ferramenta === "borracha") { setApagador(null); if (apagouAlgo.current) aoApagarFim(); }
  };
  // Objeto sob a ponta da seta (para prendê-la). Setas não servem de alvo.
  const alvoDaSeta = (x: number, y: number) =>
    objetoNoPonto(cena.elementos.filter((el) => !(el.tipo === "forma" && el.forma === "seta")), x, y, 6, MEDIDA)?.id;

  const inicio = (e: React.PointerEvent) => {
    if (ferramenta === "texto" || ferramenta === "nota" || ferramenta === "laco" || ferramenta === "selecao") return; // tratados nas camadas por cima
    if (e.pointerType === "pen") aoCaneta();
    if (e.pointerType === "touch") {
      toques.current.add(e.pointerId);
      // Dedo não risca com "só caneta"; dois dedos (pinça) nunca riscam.
      if (soCaneta || toques.current.size > 1 || multiToque.current) { cancelar(); return; }
    }
    if (e.button != null && e.button !== 0 && !canetaApagando(e.nativeEvent)) return;
    e.preventDefault();
    ref.current?.setPointerCapture(e.pointerId);
    desenhando.current = true;
    caixaFolha.current = ref.current?.getBoundingClientRect() ?? null;
    pendentes.current = [];
    comCaneta.current = e.pointerType === "pen";
    pressaoAnterior.current = e.pressure > 0 ? e.pressure : 0.5;
    const pt = ponto(e);
    if (ferramenta === "borracha") { apagouAlgo.current = false; setApagador({ x: pt.x, y: pt.y }); aoApagarParcial(pt.x, pt.y, raioApagador); apagouAlgo.current = true; }
    else if (ehForma) {
      const nova: Forma = { tipo: "forma", id: crypto.randomUUID(), forma: ehSeta ? "seta" : comFita ? "retangulo" : forma.tipo, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, cor: comFita ? COR_FITA : cor, espessura: comFita ? 1 : forma.espessura };
      if (ehSeta) { const alvo = alvoDaSeta(pt.x, pt.y); if (alvo) nova.ligaInicio = alvo; }
      setFormaViva(nova);
    } else {
      naRegua.current = regua != null && distDaRegua(pt.x, pt.y, regua) <= LIMIAR_REGUA;
      // pressao: true → a espessura segue a pressão gravada (fixa para mouse e dedo).
      const novo: Traco = ehLaser
        ? { tipo: "traco", id: crypto.randomUUID(), ferramenta: "caneta", cor: opcoes.corLaser, espessura: 5, afinar: 0, alisar: 0.5, opacidade: 0.9, pressao: false, pontos: [pt] }
        : { tipo: "traco", id: crypto.randomUUID(), ferramenta: ferramenta as Ferramenta, cor, espessura: Math.round(ajuste.tamanho), afinar: ajuste.afinar, alisar: ajuste.alisar, opacidade: ajuste.opacidade, pressao: true, pontos: [comRegua(pt)] };
      ultimoPonto.current = { x: pt.x, y: pt.y };
      setFormaSegurada(null);
      // Pincel com modelo (giz, spray...): guarda o modelo e a semente das texturas.
      if (ferramenta === "pincel" && modeloPincel !== "redondo") { novo.pincel = modeloPincel; novo.semente = novaSemente(); }
      setVivo(novo);
    }
  };
  const mover = (e: React.PointerEvent) => {
    if (!desenhando.current) return;
    if (e.pointerType === "touch" && (toques.current.size > 1 || multiToque.current)) { cancelar(); return; }
    if (ferramenta === "borracha") { const pt = ponto(e); setApagador({ x: pt.x, y: pt.y }); aoApagarParcial(pt.x, pt.y, raioApagador); }
    else if (ehForma) { const pt = ponto(e); const v = formaRef.current; if (v) setFormaViva({ ...v, x2: pt.x, y2: pt.y }); }
    else {
      // Todos os pontos que a caneta mandou desde o último quadro (mais suave no iPad).
      const nativo = e.nativeEvent as PointerEvent;
      const lista = typeof nativo.getCoalescedEvents === "function" ? nativo.getCoalescedEvents() : [];
      if (formaSeguradaRef.current) return; // já virou forma: segura até soltar
      for (const ev of lista.length ? lista : [nativo]) pendentes.current.push(comRegua(ponto(ev)));
      if (!quadro.current) quadro.current = requestAnimationFrame(() => { quadro.current = 0; descarregar(); });
      // Mexeu de verdade: recomeça a contar o "segurar".
      const ult = pendentes.current[pendentes.current.length - 1];
      if (ult && (!ultimoPonto.current || Math.hypot(ult.x - ultimoPonto.current.x, ult.y - ultimoPonto.current.y) > 2.5)) {
        ultimoPonto.current = { x: ult.x, y: ult.y };
        armarSegurar();
      }
    }
  };
  const fim = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") toques.current.delete(e.pointerId);
    if (!desenhando.current) return;
    desenhando.current = false;
    if (ferramenta === "borracha") {
      setApagador(null);
      if (apagouAlgo.current) aoApagarFim();
    } else if (ehForma) {
      const v = formaRef.current;
      setFormaViva(null);
      if (v && (Math.abs(v.x2 - v.x1) > 3 || Math.abs(v.y2 - v.y1) > 3)) {
        const nova = { ...v };
        if (ehSeta) { const alvo = alvoDaSeta(v.x2, v.y2); if (alvo && alvo !== v.ligaInicio) nova.ligaFim = alvo; }
        aoNovaForma(comFita ? fitaDoArrasto(nova) : nova);
      } else if (v) tocarFitaDoTexto(e.clientX, e.clientY);
    } else {
      naRegua.current = false;
      clearTimeout(seguraTimer.current);
      descarregar();
      const v = vivoRef.current;
      setVivo(null);
      caixaFolha.current = null;
      const fs = formaSeguradaRef.current;
      setFormaSegurada(null);
      if (!v || !v.pontos.length) return;
      if (ehLaser) {
        setRastros((r) => [...r, v]);
        timersLaser.current.push(setTimeout(() => setRastros((r) => r.filter((x) => x.id !== v.id)), 1100));
        return;
      }
      if (fs) { aoNovaForma(fs); return; }
      // Um toque parado em cima de uma fita do texto mostra a resposta, em vez de fazer um pingo.
      if (v.pontos.every((q) => Math.hypot(q.x - v.pontos[0].x, q.y - v.pontos[0].y) < 5) && tocarFitaDoTexto(e.clientX, e.clientY)) return;
      // Marca-texto reto: do primeiro ao último ponto.
      if (v.ferramenta === "marcatexto" && opcoes.marcaReto && v.pontos.length > 1) {
        const a = v.pontos[0], b = v.pontos[v.pontos.length - 1];
        aoDesenhar({ ...v, pontos: [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: a.p }, b] });
        return;
      }
      aoDesenhar(v);
    }
  };

  const semToque = ferramenta === "texto" || ferramenta === "nota" || ferramenta === "laco" || ferramenta === "selecao";
  const classe = semToque ? "caderno-desenho sem-toque" : ferramenta === "borracha" ? "caderno-desenho borracha" : "caderno-desenho";
  // Os traços já gravados só são recalculados quando a cena muda. Antes, trocar
  // a cor refazia o contorno de todos os traços de todas as páginas — no iPad
  // isso travava a tela e a cor escolhida demorava a aparecer marcada.
  const gravados = perto && <DesenhoComAula elementos={cena.elementos} imagemUrl={imagemUrl} />;
  return (
    <svg ref={ref} className={classe} viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none"
      onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerCancel={fim} onClick={(e) => { if (ferramenta !== "borracha" && soCaneta) tocarFitaDoTexto(e.clientX, e.clientY); }}>
      {gravados}
      {vivo && !formaSegurada && <g className={ehLaser ? "caderno-laser" : undefined}><TracoSvg traco={vivo} /></g>}
      {formaSegurada && <path d={caminhoDeForma(formaSegurada)} fill="none" stroke={formaSegurada.cor} strokeWidth={formaSegurada.espessura} strokeLinecap="round" strokeLinejoin="round" />}
      {rastros.map((r) => <g key={r.id} className="caderno-laser some"><TracoSvg traco={r} /></g>)}
      {formaViva && comFita && (() => { const f = fitaDoArrasto(formaViva); return <rect x={f.x1} y={f.y1} width={f.x2 - f.x1} height={f.y2 - f.y1} fill={f.cor} opacity={0.75} />; })()}
      {formaViva && !comFita && <path d={caminhoDeForma(formaViva)} fill="none" stroke={formaViva.cor} strokeWidth={formaViva.espessura} strokeLinecap="round" strokeLinejoin="round" />}
      {apagador && <circle cx={apagador.x} cy={apagador.y} r={raioApagador} className="caderno-apagador" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

/** Modelos do pincel, cada um com a sua prévia (na cor e no tamanho atuais). */
function SubPincel({ modelo, cor, ajuste, aoMudar }: { modelo: ModeloPincel; cor: string; ajuste: AjusteTraco; aoMudar: (m: ModeloPincel) => void }) {
  const corValida = /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#1f2937";
  return (
    <div className="caderno-pinceis" role="radiogroup" aria-label={t.pincel.modelo}>
      {MODELOS_PINCEL.map((m) => {
        const amostra: Traco = {
          tipo: "traco", id: `amostra-${m}`, ferramenta: "pincel", cor: corValida, espessura: Math.max(5, Math.min(12, Math.round(ajuste.tamanho))),
          afinar: ajuste.afinar, alisar: ajuste.alisar, opacidade: 1, pressao: true, pontos: PONTOS_AMOSTRA,
          ...(m !== "redondo" ? { pincel: m, semente: 2024 } : {}),
        };
        return (
          <button key={m} type="button" role="radio" aria-checked={modelo === m} className={modelo === m ? "caderno-pincel ativo" : "caderno-pincel"} onClick={() => aoMudar(m)}>
            <svg viewBox="0 0 300 80" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><TracoSvg traco={amostra} /></svg>
            <span>{t.pincel.modelos[m]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Texto sem caixa aberta: tamanho e negrito das próximas caixas. */
function SubTextoPadrao({ tamanho, aoTamanho, negrito, aoNegrito }: { tamanho: number; aoTamanho: (n: number) => void; negrito: boolean; aoNegrito: (v: boolean) => void }) {
  return (
    <span className="caderno-fmt-barra" role="group" aria-label={t.texto.formatar}>
      <button type="button" className={negrito ? "caderno-fmt ativo" : "caderno-fmt"} onClick={() => aoNegrito(!negrito)} aria-pressed={negrito} aria-label={textos.rico.negrito}><Bold size="1em" aria-hidden="true" /></button>
      <span className="caderno-fmt-grupo">
        <button type="button" className="caderno-fmt" onClick={() => aoTamanho(Math.max(12, tamanho - 2))} aria-label={t.texto.diminuir}>A−</button>
        <span className="caderno-fmt-valor" aria-live="polite">{t.texto.tamanhoAtual(tamanho)}</span>
        <button type="button" className="caderno-fmt" onClick={() => aoTamanho(Math.min(80, tamanho + 2))} aria-label={t.texto.aumentar}>A+</button>
      </span>
    </span>
  );
}

/** Pontas da caneta (estilos do Goodnotes): mudam a sensibilidade à pressão. */
/** Uma opção de ligar e desligar, com a explicação por extenso (dentro de "Mais opções"). */
function OpcaoLigar({ nome, ajuda, ligado, aoMudar }: { nome: string; ajuda: string; ligado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <div className="caderno-opcao">
      <Interruptor rotulo={nome} ligado={ligado} aoMudar={aoMudar} />
      <p className="campo-ajuda">{ajuda}</p>
    </div>
  );
}

type PontaCaneta = "tinteiro" | "esfero" | "pincel";
const PONTAS: Record<PontaCaneta, { afinar: number; alisar: number }> = {
  tinteiro: { afinar: 0.6, alisar: 0.5 },
  esfero: { afinar: 0.08, alisar: 0.55 },
  pincel: { afinar: 0.85, alisar: 0.45 },
};
const pontaDe = (a: AjusteTraco): PontaCaneta | null =>
  (Object.keys(PONTAS) as PontaCaneta[]).find((k) => Math.abs(PONTAS[k].afinar - a.afinar) < 0.02) ?? null;

/** O balão da caneta: com o que escrever, a grossura e a tinta. */
function BalaoEscrita({ ferramenta: f, aoFerramenta, cor, favoritos, aoCor, aoPrevia, ajustes, espessuras, aoEspessura, modeloPincel, aoModeloPincel, aoAjustar }: {
  ferramenta: Escrita; aoFerramenta: (f: Escrita) => void; cor: string; favoritos: string[]; aoCor: (c: string) => void; aoPrevia: (c: string) => void;
  ajustes: Record<Ferramenta, AjusteTraco>; espessuras: Record<string, number[]>; aoEspessura: (f: Ferramenta, n: number) => void;
  modeloPincel: ModeloPincel; aoModeloPincel: (m: ModeloPincel) => void; aoAjustar: (f: Escrita) => void;
}) {
  const [verPinceis, setVerPinceis] = useState(f === "pincel");
  const amostra = (k: Escrita) => {
    const a = ajustes[k];
    const traco: Traco = {
      tipo: "traco", id: `escrever-${k}`, ferramenta: k, cor: /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#1f2937", espessura: { caneta: 11, lapis: 7, pincel: 20, marcatexto: 34 }[k], afinar: a.afinar, alisar: a.alisar, opacidade: k === "marcatexto" ? 0.5 : 1, pressao: true,
      pontos: PONTOS_AMOSTRA, ...(k === "pincel" && modeloPincel !== "redondo" ? { pincel: modeloPincel, semente: 2024 } : {}),
    };
    return <svg viewBox="0 0 300 80" className="cad-amostra" aria-hidden="true"><TracoSvg traco={traco} /></svg>;
  };
  return (
    <>
      <h2>{tm.escrever}</h2>
      <EscolhasBalao rotulo={tm.escrever} valor={f} aoMudar={(v) => { aoFerramenta(v); setVerPinceis(v === "pincel"); }} opcoes={ESCRITAS.map((k) => ({ valor: k, nome: t.ferramentas.nomes[k], figura: amostra(k) }))} />
      {verPinceis && f === "pincel" && <SubPincel modelo={modeloPincel} cor={cor} ajuste={ajustes.pincel} aoMudar={aoModeloPincel} />}
      <h2>{tm.grossura}</h2>
      <Grossuras valores={espessuras[f] ?? ESPESSURAS_PADRAO[f]} atual={ajustes[f].tamanho} aoEscolher={(n) => aoEspessura(f, n)} aoAjustar={() => aoAjustar(f)} />
      <h2>{tm.tintaTitulo(nomeDaCor(cor))}</h2>
      <Tintas cor={cor} guardadas={favoritos} aoCor={aoCor} aoPrevia={aoPrevia} />
      <div className="cad-lista"><LinhaBalao desenho="ajustes" nome={tm.ajustesDe(t.ferramentas.nomes[f])} ajuda={tm.ajustesEscrita} aoTocar={() => aoAjustar(f)} /></div>
    </>
  );
}

/** As formas (com a seta), a grossura da linha e a cor: em cima no estojo, com as formas em uso. */
function BalaoFormas({ ferramenta, forma, aoForma, aoFerramenta, cor, favoritos, aoCor, aoPrevia, espessuras, aoAjustar }: {
  ferramenta: FerramentaUI; forma: AjusteForma; aoForma: (p: Partial<AjusteForma>) => void; aoFerramenta: (f: FerramentaUI) => void;
  cor: string; favoritos: string[]; aoCor: (c: string) => void; aoPrevia: (c: string) => void; espessuras: number[]; aoAjustar: () => void;
}) {
  const atual = ferramenta === "seta" ? "seta" : forma.tipo;
  return (
    <>
      <h2>{t.forma.qual}</h2>
      <div className="cad-formas" role="radiogroup" aria-label={t.forma.qual}>
        {([...FORMAS, "seta"] as const).map((f) => {
          const Icone = f === "seta" ? IconeSeta : ICONES_FORMA[f];
          return (
            <button key={f} type="button" role="radio" aria-checked={atual === f} aria-label={t.forma.nomes[f]} title={t.forma.nomes[f]}
              onClick={() => { if (f === "seta") aoFerramenta("seta"); else { aoForma({ tipo: f }); aoFerramenta("forma"); } }}><Icone size="1.5em" aria-hidden="true" /></button>
          );
        })}
      </div>
      <h2>{tm.grossura}</h2>
      <Grossuras valores={espessuras} atual={forma.espessura} aoEscolher={(n) => aoForma({ espessura: n })} aoAjustar={aoAjustar} />
      <h2>{tm.tintaTitulo(nomeDaCor(cor))}</h2>
      <Tintas cor={cor} guardadas={favoritos} aoCor={aoCor} aoPrevia={aoPrevia} />
    </>
  );
}

/** Onde a formatação do texto aparece. Na página de texto, uma tira fixa no alto da folha; na
 *  caixa de texto, uma barrinha encostada na caixa (em cima ou embaixo, onde couber). */
function TiraDoTexto({ fixa, editando, aoSlot }: { fixa: boolean; editando: string; aoSlot: (el: HTMLDivElement | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const solta = !fixa && !!editando;
  const por = useCallback(() => {
    const el = ref.current, palco = el?.offsetParent, caixa = palco?.querySelector(".caderno-caixa.editando");
    if (!el || !palco || !caixa) return;
    const c = palco.getBoundingClientRect(), r = caixa.getBoundingClientRect(), h = el.offsetHeight, w = el.offsetWidth;
    // No iPad, o teclado cobre o pé da tela: vale a parte que se vê.
    const pe = Math.min(c.bottom, (window.visualViewport?.offsetTop ?? 0) + (window.visualViewport?.height ?? window.innerHeight));
    let y = r.top - c.top - h - 30;
    if (y < 6) y = r.bottom - c.top + 12;
    y = Math.max(6, Math.min(y, pe - c.top - h - 6));
    el.style.left = `${Math.max(6, Math.min(r.left - c.left, c.width - w - 6))}px`;
    el.style.top = `${y}px`;
  }, []);
  // A caixa anda junto com a rolagem, cresce com o texto e pode ser arrastada.
  useLayoutEffect(() => { if (solta) por(); });
  useEffect(() => {
    if (!solta) return;
    const el = ref.current;
    const ro = typeof ResizeObserver === "undefined" || !el ? null : new ResizeObserver(por);
    if (el) ro?.observe(el);
    window.addEventListener("scroll", por, true);
    window.addEventListener("resize", por);
    window.visualViewport?.addEventListener("resize", por);
    const id = requestAnimationFrame(por);
    return () => { cancelAnimationFrame(id); ro?.disconnect(); window.removeEventListener("scroll", por, true); window.removeEventListener("resize", por); window.visualViewport?.removeEventListener("resize", por); };
  }, [solta, editando, por]);
  return <div ref={(el) => { ref.current = el; }} className={fixa ? "cad-tira fixa" : solta ? "cad-tira solta" : "cad-tira"}><div ref={aoSlot} className="cad-tira-slot" /></div>;
}

/** Barra deslizante com rótulo e valor mostrado. */
function Deslizante({ rotulo, valor, min, max, passo, aoMudar, mostrar }: { rotulo: string; valor: number; min: number; max: number; passo: number; aoMudar: (n: number) => void; mostrar?: (n: number) => string }) {
  const id = useId();
  return (
    <div className="campo">
      <label className="campo-rotulo deslizante-rotulo" htmlFor={id}>{rotulo} <span className="texto-suave">{mostrar ? mostrar(valor) : valor}</span></label>
      <input id={id} type="range" className="deslizante" min={min} max={max} step={passo} value={valor} onChange={(e) => aoMudar(Number(e.target.value))} />
    </div>
  );
}

/** Ajustes da ferramenta: tamanho, estabilização e pressão (sliders), com prévia. */
/** Pontos da amostra das prévias: uma onda com a pressão subindo e descendo. */
const PONTOS_AMOSTRA: Ponto[] = Array.from({ length: 44 }, (_x, i) => ({ x: 12 + i * 6.3, y: 40 + Math.sin(i / 5) * 16, p: 0.15 + 0.85 * Math.sin((i / 43) * Math.PI) }));

function AjustesFerramenta({ ferramenta, ajuste, modeloPincel, opcoes, aoOpcoes, aoMudar, aoFechar }: { opcoes: OpcoesCaderno; aoOpcoes: (p: Partial<OpcoesCaderno>) => void; ferramenta: Ferramenta; ajuste: AjusteTraco; modeloPincel: ModeloPincel; aoMudar: (p: Partial<AjusteTraco>) => void; aoFechar: () => void }) {
  const amostra: Traco = {
    tipo: "traco", id: "amostra", ferramenta, cor: "#1f2937", espessura: Math.round(ajuste.tamanho * 1.15), afinar: ajuste.afinar, alisar: ajuste.alisar, opacidade: ajuste.opacidade, pressao: true,
    ...(ferramenta === "pincel" && modeloPincel !== "redondo" ? { pincel: modeloPincel, semente: 12345 } : {}),
    pontos: PONTOS_AMOSTRA,
  };
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <div className="formulario">
      <div className="caderno-previa-traco">
        <svg viewBox="0 0 300 80" preserveAspectRatio="xMidYMid meet" aria-label={t.ferramentas.previa}>
          <TracoSvg traco={amostra} />
        </svg>
      </div>
      {ferramenta === "caneta" && (
        <Segmentado rotulo={t.contexto.ponta} valor={pontaDe(ajuste) ?? ""} aoMudar={(v) => aoMudar(PONTAS[v as PontaCaneta])}
          opcoes={(Object.keys(PONTAS) as PontaCaneta[]).map((p) => ({ valor: p, nome: t.contexto.pontas[p] }))} />
      )}
      <Deslizante rotulo={t.ferramentas.tamanho} valor={ajuste.tamanho} min={1} max={30} passo={0.5} aoMudar={(n) => aoMudar({ tamanho: n })} mostrar={(n) => `${n.toFixed(1)} px`} />
      <Deslizante rotulo={t.ferramentas.opacidade} valor={ajuste.opacidade} min={0.1} max={1} passo={0.05} aoMudar={(n) => aoMudar({ opacidade: n })} mostrar={pct} />
      <Deslizante rotulo={t.ferramentas.estabilizacao} valor={ajuste.alisar} min={0} max={0.9} passo={0.05} aoMudar={(n) => aoMudar({ alisar: n })} mostrar={pct} />
      <p className="campo-ajuda">{t.ferramentas.estabilizacaoAjuda}</p>
      <Deslizante rotulo={t.ferramentas.pressao} valor={ajuste.afinar} min={0} max={0.9} passo={0.05} aoMudar={(n) => aoMudar({ afinar: n })} mostrar={pct} />
      <p className="campo-ajuda">{t.ferramentas.pressaoAjuda}</p>
      {(ferramenta === "caneta" || ferramenta === "lapis") && (
        <>
          <OpcaoLigar nome={t.contexto.segurarForma} ajuda={t.contexto.segurarFormaAjuda} ligado={opcoes.segurarForma} aoMudar={(v) => aoOpcoes({ segurarForma: v })} />
          <OpcaoLigar nome={t.contexto.rabiscarApaga} ajuda={t.contexto.rabiscarApagaAjuda} ligado={opcoes.rabiscarApaga} aoMudar={(v) => aoOpcoes({ rabiscarApaga: v })} />
        </>
      )}
      {ferramenta === "marcatexto" && <OpcaoLigar nome={t.contexto.linhaReta} ajuda={t.contexto.linhaRetaAjuda} ligado={opcoes.marcaReto} aoMudar={(v) => aoOpcoes({ marcaReto: v })} />}
      <div className="janela-acoes">
        <Button className="botao principal" onPress={aoFechar}>{textos.comum.fechar}</Button>
      </div>
    </div>
  );
}

/** Ajustes da caixa de texto: por ora, o tamanho da letra das novas caixas. */
function AjustesTexto({ tamanho, cor, aoMudar, aoFechar }: { tamanho: number; cor: string; aoMudar: (n: number) => void; aoFechar: () => void }) {
  return (
    <div className="formulario">
      <div className="caderno-previa-traco">
        <span style={{ color: /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#1f2937", fontSize: `${Math.min(tamanho, 40)}px`, lineHeight: 1.2 }}>Aa Bb</span>
      </div>
      <Deslizante rotulo={t.texto.tamanho} valor={tamanho} min={12} max={80} passo={2} aoMudar={aoMudar} mostrar={(n) => `${n} px`} />
      <p className="campo-ajuda">{t.texto.novoAjuda}</p>
      <div className="janela-acoes">
        <Button className="botao principal" onPress={aoFechar}>{textos.comum.fechar}</Button>
      </div>
    </div>
  );
}

/** Ajustes das formas e da seta: a espessura da linha, com prévia (a forma em
 *  si se escolhe na barra, que se estende ao tocar na ferramenta). */
function AjustesForma({ ajuste, seta, cor, aoMudar, aoFechar }: { ajuste: AjusteForma; seta: boolean; cor: string; aoMudar: (p: Partial<AjusteForma>) => void; aoFechar: () => void }) {
  const corValida = /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#1f2937";
  const previa: Forma = seta
    ? { tipo: "forma", id: "p", forma: "seta", x1: 40, y1: 56, x2: 260, y2: 24, cor: corValida, espessura: ajuste.espessura }
    : { tipo: "forma", id: "p", forma: ajuste.tipo, x1: 110, y1: 10, x2: 190, y2: 70, cor: corValida, espessura: ajuste.espessura };
  return (
    <div className="formulario">
      <div className="caderno-previa-traco">
        <svg viewBox="0 0 300 80" preserveAspectRatio="xMidYMid meet" aria-label={t.ferramentas.previa}>
          <path d={caminhoDeForma(previa)} fill="none" stroke={corValida} strokeWidth={ajuste.espessura} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <Deslizante rotulo={t.forma.espessura} valor={ajuste.espessura} min={1} max={16} passo={0.5} aoMudar={(n) => aoMudar({ espessura: n })} mostrar={(n) => `${n.toFixed(1)} px`} />
      <p className="campo-ajuda">{seta ? t.seta.ajuda : t.forma.ajuda}</p>
      <div className="janela-acoes">
        <Button className="botao principal" onPress={aoFechar}>{textos.comum.fechar}</Button>
      </div>
    </div>
  );
}

/** Ajustes da borracha: o modo (pedaço ou objeto inteiro) e o tamanho, com prévia. */
function AjustesBorracha({ tamanho, modo, volta, aoVolta, aoModo, aoMudar, aoFechar }: { volta: boolean; aoVolta: (v: boolean) => void; tamanho: number; modo: ModoBorracha; aoModo: (m: ModoBorracha) => void; aoMudar: (n: number) => void; aoFechar: () => void }) {
  return (
    <div className="formulario">
      <div className="caderno-previa-traco">
        <svg viewBox="0 0 300 80" preserveAspectRatio="xMidYMid meet" aria-label={t.ferramentas.previa}>
          <circle cx="150" cy="40" r={Math.min(tamanho / 2, 38)} fill="none" stroke="#6f747c" strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
      </div>
      <Segmentado rotulo={t.borracha.modo} valor={modo} aoMudar={(v) => aoModo(v as ModoBorracha)}
        opcoes={[{ valor: "pedaco", nome: t.borracha.modos.pedaco }, { valor: "objeto", nome: t.borracha.modos.objeto }]} />
      <Deslizante rotulo={t.ferramentas.tamanho} valor={tamanho} min={8} max={60} passo={2} aoMudar={aoMudar} mostrar={(n) => `${n} px`} />
      <p className="campo-ajuda">{t.ferramentas.borrachaAjuda}</p>
      <OpcaoLigar nome={t.contexto.voltarFerramenta} ajuda={t.contexto.voltarFerramentaAjuda} ligado={volta} aoMudar={aoVolta} />
      <div className="janela-acoes">
        <Button className="botao principal" onPress={aoFechar}>{textos.comum.fechar}</Button>
      </div>
    </div>
  );
}

type AlvoFolha = "atual" | "todas" | { de: number; ate: number };
function EditorFolha({ inicial, tamanho, total, atual, ia, aoMudarIa, aoAplicar, aoFechar }: { inicial: Papel; tamanho: string; total: number; atual: number; ia: EstadoIa | null; aoMudarIa: (e: EstadoIa) => void; aoAplicar: (p: Papel, alvo: AlvoFolha) => void; aoFechar: () => void }) {
  const [papel, setPapel] = useState<PapelPagina>(inicial);
  if (papel.capa) {
    // Página-capa: escolhe o modelo da capa (o resto se edita na própria página).
    return (
      <div className="formulario">
        <div className="caderno-folha-previa"><Folha papel={papel} tamanho={tamanho} className="caderno-folha" /></div>
        <EscolherCapa capa={papel.capa} aoMudar={(capa) => setPapel((p) => ({ ...p, capa }))} ia={ia} aoMudarIa={aoMudarIa} />
        <p className="campo-ajuda">{t.folha.capaAjuda}</p>
        <div className="janela-acoes">
          <Button className="botao" onPress={() => setPapel((p) => semCapa(p))}>{t.folha.virarFolha}</Button>
          <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
          <Button className="botao principal" onPress={() => aoAplicar(papel, "atual")}>{t.folha.aplicar}</Button>
        </div>
      </div>
    );
  }
  const varias = total > 1;
  const [alvo, setAlvo] = useState<"atual" | "intervalo" | "todas">("atual");
  const [de, setDe] = useState(atual);
  const [ate, setAte] = useState(total);
  const mudar = (campo: Partial<Papel>) => setPapel((p) => ({ ...p, ...campo }));
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const aplicar = () => {
    if (!varias || alvo === "atual") return aoAplicar(papel, "atual");
    if (alvo === "todas") return aoAplicar(papel, "todas");
    const d = Math.min(de, ate), a = Math.max(de, ate);
    aoAplicar(papel, { de: Math.max(1, d), ate: Math.min(total, a) });
  };
  return (
    <div className="formulario">
      <div className="caderno-folha-previa"><Folha papel={papel} tamanho={tamanho} className="caderno-folha" /></div>

      <div className="campo">
        <span className="campo-rotulo">{t.folha.modelo}</span>
        <div className="caderno-modelos">
          {MODELOS_PAPEL.map((m) => (
            <button key={m} type="button" className={papel.modelo === m ? "caderno-modelo atual" : "caderno-modelo"} onClick={() => mudar({ modelo: m as ModeloPapel })} aria-pressed={papel.modelo === m}>
              <Folha papel={{ ...papel, modelo: m as ModeloPapel }} tamanho="a5" className="caderno-modelo-mini" />
              <span className="pequeno">{t.folha.modelos[m as keyof typeof t.folha.modelos]}</span>
            </button>
          ))}
        </div>
      </div>

      <SeletorCor rotulo={t.folha.corPapel} valor={papel.corPapel} opcoes={CORES_PAPEL} antigas={HEX_ETIQUETA} aoMudar={(corPapel) => mudar({ corPapel })} />
      <Deslizante rotulo={t.folha.opacPapel} valor={papel.opacPapel ?? 1} min={0.1} max={1} passo={0.05} aoMudar={(n) => mudar({ opacPapel: n })} mostrar={pct} />
      {papel.modelo !== "liso" && (
        <>
          <SeletorCor rotulo={t.folha.corLinha} valor={papel.corLinha} opcoes={CORES_LINHA} antigas={HEX_ETIQUETA} aoMudar={(corLinha) => mudar({ corLinha })} />
          <Deslizante rotulo={t.folha.opacLinha} valor={papel.opacLinha ?? 1} min={0.1} max={1} passo={0.05} aoMudar={(n) => mudar({ opacLinha: n })} mostrar={pct} />
          <Segmentado rotulo={t.folha.espacamento} valor={String(papel.espacamento)} aoMudar={(v) => mudar({ espacamento: Number(v) })} opcoes={[{ valor: "24", nome: t.folha.espacamentos.apertado }, { valor: "32", nome: t.folha.espacamentos.normal }, { valor: "44", nome: t.folha.espacamentos.largo }]} />
          <Segmentado rotulo={t.folha.espessura} valor={String(papel.espessura)} aoMudar={(v) => mudar({ espessura: Number(v) })} opcoes={[{ valor: "0.6", nome: t.folha.espessuras.fina }, { valor: "1", nome: t.folha.espessuras.media }, { valor: "2", nome: t.folha.espessuras.grossa }]} />
        </>
      )}
      <Interruptor rotulo={t.folha.margem} ligado={papel.margem} aoMudar={(margem) => mudar({ margem })} />
      <Interruptor rotulo={t.folha.cabecalho} ligado={papel.cabecalho} aoMudar={(cabecalho) => mudar({ cabecalho })} />

      {varias && (
        <>
          <Segmentado rotulo={t.folha.aplicarEm} valor={alvo} aoMudar={(v) => setAlvo(v as typeof alvo)}
            opcoes={[{ valor: "atual", nome: t.folha.alvos.atual }, { valor: "intervalo", nome: t.folha.alvos.intervalo }, { valor: "todas", nome: t.folha.alvos.todas }]} />
          {alvo === "intervalo" && (
            <div className="caderno-intervalo">
              <label className="caderno-intervalo-campo">{t.folha.intervaloDe}
                <input type="number" min={1} max={total} value={de} onChange={(e) => setDe(Number(e.target.value))} aria-label={t.folha.intervaloDe} />
              </label>
              <label className="caderno-intervalo-campo">{t.folha.intervaloAte}
                <input type="number" min={1} max={total} value={ate} onChange={(e) => setAte(Number(e.target.value))} aria-label={t.folha.intervaloAte} />
              </label>
            </div>
          )}
        </>
      )}

      <div className="janela-acoes">
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" onPress={aplicar}>{t.folha.aplicar}</Button>
      </div>
    </div>
  );
}
