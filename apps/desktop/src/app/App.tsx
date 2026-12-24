import { AulaFora } from "../caderno/aula/AulaFora";
import { pararAula } from "../caderno/aula/gravador";
import { pedirAbrir } from "./abrirDepois";
import { avisarMudanca } from "../dados";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import { Paleta } from "./Paleta";
import { recarregarRecursos } from "../ditado/recursos";
import { BloqueioAutomatico } from "./BloqueioAutomatico";
import { CriarCofre } from "../acesso/CriarCofre";
import { Desbloquear } from "../acesso/Desbloquear";
import { MolduraAcesso } from "../acesso/Moldura";
import { aplicarAparencia, forcarTrava, modoEfetivo } from "../aparencia";
import { api, MODO_WEB, noApp, type Situacao } from "../api";
import { acaoDoEvento, SO_ABERTO, type AcaoAtalho } from "../atalhos";
import { Aviso } from "../componentes/Campo";
import { usePreferencias } from "../estado";
import { Agenda } from "../agenda/Agenda";
import { PaginaFoco, ProvedorFoco } from "../foco/Foco";
import { Ajustes } from "../paginas/Ajustes";
import { Aparencia } from "../paginas/Aparencia";
import { Rotinas } from "../rotinas/Rotinas";
import { BaixaEnergia } from "../energia/BaixaEnergia";
import { PaginaEnergia } from "../energia/Energia";
import { LembreteCorpo } from "../energia/LembreteCorpo";
import { PaginaSaude } from "../saude/Saude";
import { LembretesRemedio } from "../saude/LembretesRemedio";
import { JanelaPlanoDeCrise } from "../saude/PlanoDeCrise";
import { PaginaCuidado } from "../cuidado/Cuidado";
import { PaginaEstudos } from "../academico/Estudos";
import { PaginaDinheiro } from "../dinheiro/Dinheiro";
import { PaginaLazer } from "../lazer/Lazer";
import { PaginaOrganizacao } from "../organizacao/Organizacao";
import { PaginaCaderno } from "../caderno/Caderno";
import { ProvedorImersivo } from "./Imersivo";
import { PaginaLeitura } from "../leitura/Leitura";
import { AvisosDeTransicao } from "./Avisos";
import { Ideias } from "../paginas/Ideias";
import { Hoje } from "../paginas/Hoje";
import { Projeto } from "../paginas/Projeto";
import { Projetos } from "../paginas/Projetos";
import { TAMANHOS } from "../preferencias";
import { ProvedorLimite } from "../projetos/Limite";
import { textos } from "../textos/pt-BR";
import { PaginaCompras } from "../compras/Compras";
import { PaginaPets } from "../pets/Pets";
import { Captura } from "./Captura";
import type { Coisa } from "./coisas";
import { JanelaAtalhos } from "./JanelaAtalhos";
import { AvisoGuardar } from "./AvisoGuardar";
import { InstalarCartao } from "./InstalarCartao";
import { primeiroDia } from "./lembrarCopia";
import { Mais } from "./Mais";
import { Rede } from "./Rede";
import { Ajuda } from "../ajuda/Ajuda";
import { Moldura, type Lugar, type Secao } from "./Moldura";
import { CONTAR_PROBLEMA } from "./problemas";
import { ProvedorRecado } from "./Recado";
import { ProvedorAtualizacao } from "../atualizacao/atualizacao";
import { AvisoAtualizacao, AvisoDaLoja } from "../atualizacao/TelasAtualizacao";
import { ProvedorSincronia } from "../sincronia/ProvedorSincronia";
import { guardarPendencias } from "../pendencias";

const tp = textos.rede.partes;

export function App() {
  const { prefs, mudar } = usePreferencias();
  const [situacao, setSituacao] = useState<Situacao | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  // Histórico de lugares, para as setas de voltar e avançar (como num navegador).
  const [historico, setHistorico] = useState<{ lugares: Lugar[]; posicao: number }>({ lugares: [{ secao: "inicio", projeto: null }], posicao: 0 });
  const { secao, projeto: projetoAberto, tela: telaExtra } = historico.lugares[historico.posicao];
  const [atalhosAbertos, setAtalhosAbertos] = useState(false);
  const [capturando, setCapturando] = useState(false);
  const [planoCrise, setPlanoCrise] = useState(false);
  // Captura pedida com o Órbita bloqueado: abre logo depois de desbloquear.
  const capturaPendente = useRef(false);

  const atualizar = useCallback(() => {
    api.situacao().then(
      (s) => (setSituacao(s), setFalha(null)),
      (e) => setFalha(e instanceof Error ? e.message : String(e)),
    );
  }, []);
  useEffect(atualizar, [atualizar]);

  const aberto = situacao?.aberto ?? false;
  // Bloqueado, a tela de entrada fica sempre legível (com a trava de contraste).
  useEffect(() => {
    forcarTrava(!aberto);
    aplicarAparencia(prefs);
  }, [aberto, prefs]);
  // Microfone e revisão nos campos dependem de dados que só abrem com o cofre.
  useEffect(() => {
    if (aberto) void recarregarRecursos();
  }, [aberto]);

  // Conta Google ou Microsoft ligada: uma cópia por dia, quietinho. Falha fica anotada em Ajustes.
  useEffect(() => {
    if (!aberto) return;
    const id = setTimeout(() => void api.nuvemEnviar(true).catch(() => undefined), 15_000);
    return () => clearTimeout(id);
  }, [aberto]);

  const navegar = useCallback((lugar: Lugar) => {
    setHistorico(({ lugares, posicao }) => {
      const atual = lugares[posicao];
      if (atual.secao === lugar.secao && atual.projeto === lugar.projeto && atual.tela === lugar.tela) return { lugares, posicao };
      // Ir para um lugar novo descarta o "avançar", como num navegador. Guarda no máximo 50.
      const novos = [...lugares.slice(0, posicao + 1), lugar].slice(-50);
      return { lugares: novos, posicao: novos.length - 1 };
    });
  }, []);
  const irPara = useCallback((s: Secao) => navegar({ secao: s, projeto: null }), [navegar]);
  const abrirProjeto = useCallback((id: string) => navegar({ secao: "projetos", projeto: id }), [navegar]);
  /** Vai até algo achado pelo nome (um espaço, um projeto, um caderno...). */
  const [vezAberta, setVezAberta] = useState(0); // a tela recomeça, para abrir a coisa mesmo já estando no espaço dela
  const abrirCoisa = useCallback((c: Coisa) => { c.antes?.(); if (c.antes) setVezAberta((v) => v + 1); if (c.projeto) abrirProjeto(c.projeto); else if (c.tela) navegar({ secao: "inicio", projeto: null, tela: c.tela }); else irPara(c.secao); }, [abrirProjeto, irPara, navegar]);
  // "Tudo" (todos os espaços) é uma tela à parte, fora da lista de espaços.
  const irParaMais = useCallback(() => navegar({ secao: "inicio", projeto: null, tela: "mais" }), [navegar]);
  const irParaAjuda = useCallback(() => navegar({ secao: "inicio", projeto: null, tela: "ajuda" }), [navegar]);
  const verNovidades = useCallback(() => { mudar({ baixaEnergia: false }); pedirAbrir("abaAjuda", "novidades"); irParaAjuda(); }, [mudar, irParaAjuda]);
  const contarProblema = useCallback(() => { mudar({ baixaEnergia: false }); pedirAbrir("abaAjuda", "problema"); irParaAjuda(); }, [mudar, irParaAjuda]);
  // Quem está lá dentro (o painel da IA, os Ajustes) também pode levar até "Contar um problema".
  useEffect(() => {
    window.addEventListener(CONTAR_PROBLEMA, contarProblema);
    return () => window.removeEventListener(CONTAR_PROBLEMA, contarProblema);
  }, [contarProblema]);
  const voltar = useCallback(() => setHistorico((h) => ({ ...h, posicao: Math.max(0, h.posicao - 1) })), []);
  const avancar = useCallback(() => setHistorico((h) => ({ ...h, posicao: Math.min(h.lugares.length - 1, h.posicao + 1) })), []);

  // Botões de voltar e avançar do mouse.
  useEffect(() => {
    const aoClicar = (e: MouseEvent) => {
      if (e.button === 3) (e.preventDefault(), voltar());
      if (e.button === 4) (e.preventDefault(), avancar());
    };
    window.addEventListener("mouseup", aoClicar);
    return () => window.removeEventListener("mouseup", aoClicar);
  }, [voltar, avancar]);

  const [paleta, setPaleta] = useState(false);
  const pedirCaptura = useCallback(() => {
    if (aberto) setCapturando(true);
    else capturaPendente.current = true;
  }, [aberto]);

  const aoAbrir = useCallback(() => {
    irPara("inicio");
    atualizar();
  }, [atualizar, irPara]);

  useEffect(() => {
    if (aberto && capturaPendente.current) {
      capturaPendente.current = false;
      setCapturando(true);
    }
  }, [aberto]);

  // Atalho global (Ctrl+Alt+Espaço), vindo da parte nativa.
  useEffect(() => {
    if (!noApp) return;
    const parar = listen("capturar", pedirCaptura);
    return () => void parar.then((f) => f());
  }, [pedirCaptura]);

  const bloquear = useCallback(async () => {
    setCapturando(false);
    // Gravando uma aula: guarda antes de trancar (trancado, o som não teria onde entrar).
    await pararAula().catch(() => null);
    await guardarPendencias();
    try {
      await api.bloquear();
    } catch (e) {
      // No navegador, sem conseguir guardar, bloquear apagaria o que está só na memória: o aviso já está na tela.
      return console.error("Órbita: não bloqueou", e);
    }
    atualizar();
  }, [atualizar]);

  useEffect(() => {
    const executar: Record<AcaoAtalho, () => void> = {
      verAtalhos: () => setAtalhosAbertos(true),
      capturar: pedirCaptura,
      irInicio: () => irPara("inicio"),
      irIdeias: () => irPara("ideias"),
      irProjetos: () => irPara("projetos"),
      irAgenda: () => irPara("agenda"),
      irRotinas: () => irPara("rotinas"),
      irFoco: () => irPara("foco"),
      irEnergia: () => irPara("energia"),
      irSaude: () => irPara("saude"),
      planoDeCrise: () => setPlanoCrise(true),
      alternarBaixaEnergia: () => mudar({ baixaEnergia: !prefs.baixaEnergia }),
      irAparencia: () => irPara("aparencia"),
      irAjustes: () => irPara("ajustes"),
      voltar,
      avancar,
      alternarBaixoEstimulo: () => mudar({ baixoEstimulo: !prefs.baixoEstimulo }),
      alternarClaroEscuro: () => mudar({ modoCor: modoEfetivo(prefs) === "escuro" ? "claro" : "escuro" }),
      aumentarLetra: () => mudar({ tamanho: Math.min(prefs.tamanho + 1, TAMANHOS.length - 1) }),
      diminuirLetra: () => mudar({ tamanho: Math.max(prefs.tamanho - 1, 0) }),
      letraPadrao: () => mudar({ tamanho: 2 }),
      bloquear: () => void bloquear(),
    };
    const aoTeclar = (e: KeyboardEvent) => {
      // Ctrl + K: buscar ou fazer algo, de qualquer tela (se o editor de texto não usou a tecla).
      if (aberto && !e.defaultPrevented && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); setPaleta(true); return; }
      // Quem já tratou a tecla (o editor de texto, o zoom do caderno) tem a vez:
      // assim Ctrl+Shift+L alinha o texto em vez de trocar o claro/escuro.
      if (e.defaultPrevented) return;
      const acao = acaoDoEvento(e);
      if (!acao || (!aberto && SO_ABERTO.includes(acao))) return;
      e.preventDefault();
      executar[acao]();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [prefs, mudar, aberto, bloquear, irPara, pedirCaptura, voltar, avancar]);

  let tela;
  if (falha)
    tela = (
      <MolduraAcesso>
        <h1>{textos.falha.titulo}</h1>
        <p>{textos.falha.texto}</p>
        <Aviso>{falha}</Aviso>
      </MolduraAcesso>
    );
  else if (!situacao) tela = null;
  else if (!situacao.existe) tela = <CriarCofre aoConcluir={aoAbrir} />;
  else if (!situacao.aberto) tela = <Desbloquear key={situacao.modo} situacao={situacao} aoAbrir={aoAbrir} />;
  else {
    let pagina;
    if (secao === "organizacao") pagina = <PaginaOrganizacao />;
    else if (secao === "ideias") pagina = <Ideias />;
    else if (secao === "agenda") pagina = <Agenda aoAbrirProjeto={abrirProjeto} />;
    else if (secao === "rotinas") pagina = <Rotinas />;
    else if (secao === "foco") pagina = <PaginaFoco />;

    else if (secao === "projetos")
      pagina = projetoAberto ? (
        <Projeto key={projetoAberto} id={projetoAberto} aoVoltar={() => irPara("projetos")} />
      ) : (
        <Projetos aoAbrir={abrirProjeto} aoMudarLimite={() => irPara("ajustes")} />
      );
    else if (secao === "saude" || secao === "energia" || secao === "cuidado")
      // Energia e Cuidado moram dentro da Saúde: os caminhos antigos abrem a aba certa.
      pagina = <PaginaSaude key={secao} abaPedida={secao === "energia" ? "energia" : secao === "cuidado" ? "consultas" : undefined} aoAbrirPlanoDeCrise={() => setPlanoCrise(true)}
        energia={<PaginaEnergia aoLigarBaixa={() => mudar({ baixaEnergia: true })} aoAbrirProjeto={abrirProjeto} />} profissionais={<PaginaCuidado />} />;
    else if (secao === "estudos") pagina = <PaginaEstudos aoIr={irPara} aoAbrirProjeto={abrirProjeto} />;
    else if (secao === "dinheiro") pagina = <PaginaDinheiro />;
    else if (secao === "compras") pagina = <PaginaCompras />;
    else if (secao === "pets") pagina = <PaginaPets />;
    else if (secao === "hobbies") pagina = <PaginaLazer />;
    else if (secao === "leitura") pagina = <PaginaLeitura />;
    else if (secao === "caderno") pagina = <PaginaCaderno />;
    else if (secao === "aparencia") pagina = <Aparencia />;
    else if (secao === "ajustes") pagina = <Ajustes modo={situacao.modo} temSenha={situacao.temSenha} aoMudarSeguranca={atualizar} aoRestaurar={aoAbrir} />;
    else if (telaExtra === "mais")
      pagina = <Mais aoIr={irPara} aoVerAtalhos={() => setAtalhosAbertos(true)} aoBloquear={() => void bloquear()} aoAjuda={irParaAjuda} />;
    else if (telaExtra === "ajuda")
      pagina = <Ajuda aoIr={irPara} aoTudo={irParaMais} aoVerAtalhos={() => setAtalhosAbertos(true)} aoPlanoDeCrise={() => setPlanoCrise(true)} />;
    else pagina = <Hoje aoAbrirProjeto={abrirProjeto} aoIr={irPara} aoLigarBaixa={() => mudar({ baixaEnergia: true })} aoAjuda={irParaAjuda} />;
    tela = (
      <ProvedorAtualizacao procurarAoAbrir={prefs.procurarAtualizacao}>
       <ProvedorSincronia>
        <ProvedorLimite>
          <ProvedorFoco>
           <ProvedorImersivo>
            <Rede tipo="parte" onde={tp.bloqueio}><BloqueioAutomatico minutos={prefs.bloqueioAuto} aoBloquear={bloquear} /></Rede>
            <Rede tipo="parte" onde={tp.remedios}><LembretesRemedio aberto={aberto} /></Rede>
            <Rede tipo="parte" onde={tp.corpo}><LembreteCorpo aberto={aberto} /></Rede>
            {prefs.baixaEnergia ? (
              <>
                <Rede tipo="parte" onde={tp.avisos}><AvisosDeTransicao config={prefs.avisos} aberto={aberto} /></Rede>
                <Rede tipo="tela" onde={textos.baixaEnergia.titulo} aoHoje={() => { mudar({ baixaEnergia: false }); irPara("inicio"); }} aoContar={contarProblema}>
                  <BaixaEnergia aoSair={() => mudar({ baixaEnergia: false })} aoCapturar={pedirCaptura} />
                </Rede>
              </>
            ) : (
              <Moldura
                secao={secao}
                tela={telaExtra}
                aoEscolherSecao={irPara}
                aoMais={irParaMais}
                aoCapturar={pedirCaptura}
                aoAbrir={abrirCoisa}
                navegacao={{ podeVoltar: historico.posicao > 0, podeAvancar: historico.posicao < historico.lugares.length - 1, voltar, avancar }}>
                <Rede tipo="parte" onde={tp.avisos}><AvisosDeTransicao config={prefs.avisos} aberto={aberto} /></Rede>
                <Rede tipo="parte" onde={tp.atualizacao}><AvisoAtualizacao /><AvisoDaLoja aoVerMudancas={verNovidades} /></Rede>
                <Rede tipo="parte" onde={tp.instalar}><InstalarCartao aqui={secao === "inicio" && !telaExtra && !primeiroDia(prefs)} /></Rede>
                {/* Trocar de lugar começa a tela de novo: uma que parou não prende a pessoa. */}
                <Rede key={`${secao}|${projetoAberto ?? ""}|${telaExtra ?? ""}|${vezAberta}`} tipo="tela" onde={telaExtra ? textos.rede.telas[telaExtra] : textos.secoes[secao]}
                  aoHoje={secao === "inicio" && !telaExtra ? undefined : () => irPara("inicio")} aoContar={telaExtra === "ajuda" ? undefined : contarProblema}>
                  {pagina}
                </Rede>
              </Moldura>
            )}
            <Rede tipo="parte" onde={tp.busca}><Paleta aberta={paleta} aoFechar={() => setPaleta(false)} aoAbrir={abrirCoisa} /></Rede>
            <Rede tipo="parte" onde={tp.captura}><Captura aberta={capturando} aoFechar={() => setCapturando(false)} /></Rede>
            <Rede tipo="parte" onde={tp.aula}><AulaFora aoIrAoCaderno={(id) => { if (prefs.baixaEnergia) mudar({ baixaEnergia: false }); pedirAbrir("caderno", id); irPara("caderno"); avisarMudanca(); }} /></Rede>
           </ProvedorImersivo>
          </ProvedorFoco>
        </ProvedorLimite>
       </ProvedorSincronia>
      </ProvedorAtualizacao>
    );
  }

  return (
    <ProvedorRecado>
      {tela}
      {MODO_WEB && <Rede tipo="parte" onde={tp.guardar}><AvisoGuardar /></Rede>}
      <Rede tipo="parte" onde={tp.atalhos}><JanelaAtalhos aberta={atalhosAbertos} aoFechar={() => setAtalhosAbertos(false)} /></Rede>
      <Rede tipo="parte" onde={tp.crise}><JanelaPlanoDeCrise aberta={planoCrise && aberto} aoFechar={() => setPlanoCrise(false)} /></Rede>
    </ProvedorRecado>
  );
}
