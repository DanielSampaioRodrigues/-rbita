import { Sparkles } from "../icones";
import { useEffect, useRef, useState } from "react";
import { Button, Form } from "react-aria-components";
import { api, ErroOrbita, MODO_WEB, type ProvedorVisivel } from "../api";
import { Aviso, Campo } from "../componentes/Campo";
import { Janela } from "../componentes/Janela";
import { Segmentado } from "../componentes/Segmentado";
import { avisarMudanca } from "../dados";
import { ConferirItens, comoLinhas, faltando, guardarLinhas, type Linha } from "../ia/ConferirItens";
import { marcarAvisado, precisaAvisar } from "../ia/avisoSensivel";
import { pareceSensivel } from "../ia/sensivel";
import { textos } from "../textos/pt-BR";
import { useRecursos } from "../ditado/recursos";
import { guardarEm, type LugarDeGuardar } from "./lugares";
import { useOndeGuardar } from "./ondeGuardar";
import { useRecado } from "./Recado";

const t = textos.captura;
const ti = textos.ia;

/** Sem mouse nem teclado de verdade: Enter pula linha, como no resto do aparelho. */
const TOQUE = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

type Fase = "escrever" | "sensivel" | "bloqueado" | "separando" | "conferir";

/**
 * Captura sem atrito: escreve, Enter, pronto. O lugar já vem marcado pelo
 * palpite, como no campo do alto, e a pessoa troca se quiser.
 * Com IA ligada para a conversa, "Separar com IA" divide o texto em ideias,
 * tarefas e compromissos, e a pessoa confere antes de guardar.
 */
export function Captura({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [fase, setFase] = useState<Fase>("escrever");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [provedor, setProvedor] = useState<ProvedorVisivel | null>(null);
  const [bloqueiaSensivel, setBloqueiaSensivel] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // Conversa: pedidos de mudança na lista separada.
  const [mudanca, setMudanca] = useState("");
  const [pedidos, setPedidos] = useState<string[]>([]);
  const [ajustando, setAjustando] = useState(false);
  const [avisoMudanca, setAvisoMudanca] = useState<"sensivel" | "bloqueado" | null>(null);
  const [refeita, setRefeita] = useState(false);
  const pedidoAtual = useRef(0);
  const recado = useRecado();
  const escrito = texto.trim();
  // O lugar acompanha o palpite até a pessoa escolher outro.
  const { sugerido, visiveis } = useOndeGuardar(escrito, aberta);
  const [escolhido, setEscolhido] = useState<LugarDeGuardar | null>(null);
  const lugar = escolhido ?? sugerido;
  const temDitado = !!useRecursos().ditado?.instalado;

  useEffect(() => {
    if (!aberta) return;
    setFase("escrever");
    setErro(null);
    setEscolhido(null);
    setPedidos([]);
    setMudanca("");
    api.estadoIa().then(
      (e) => (setProvedor(e.provedores.find((p) => p.id === e.funcoes.conversa) ?? null), setBloqueiaSensivel(e.bloquearSensivel)),
      () => setProvedor(null),
    );
  }, [aberta]);

  const fechar = () => {
    pedidoAtual.current++;
    aoFechar();
  };

  const terminar = (mensagem: string) => {
    setTexto("");
    setLinhas([]);
    setErro(null);
    avisarMudanca();
    recado(mensagem);
    fechar();
  };

  const guardar = async (onde: LugarDeGuardar = lugar) => {
    if (!escrito) return;
    try {
      terminar(await guardarEm(onde, escrito));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  };

  const separar = async (confirmouSensivel = false) => {
    if (!texto.trim() || !provedor) return;
    const sensivel = pareceSensivel(texto);
    if (confirmouSensivel) void marcarAvisado(provedor.id);
    else if (await precisaAvisar(sensivel, provedor, bloqueiaSensivel)) return setFase(bloqueiaSensivel ? "bloqueado" : "sensivel");
    const este = ++pedidoAtual.current;
    setErro(null);
    setFase("separando");
    try {
      const o = await api.organizarTextoIa(texto, sensivel);
      if (este !== pedidoAtual.current) return;
      setLinhas(comoLinhas(o.itens));
      setPedidos([]);
      setRefeita(false);
      setFase("conferir");
    } catch (e) {
      if (este !== pedidoAtual.current) return;
      setErro(e instanceof ErroOrbita ? e.message : String(e));
      setFase("escrever");
    }
  };

  const pedirMudanca = async (confirmouSensivel = false) => {
    if (!mudanca.trim() || !provedor) return;
    const sensivel = pareceSensivel(`${texto}\n${mudanca}`);
    // O texto já foi conferido ao separar; aqui só avisa se o pedido trouxer algo sensível novo.
    if (confirmouSensivel) void marcarAvisado(provedor.id);
    else if (pareceSensivel(mudanca) && !pareceSensivel(texto) && (await precisaAvisar(true, provedor, bloqueiaSensivel)))
      return setAvisoMudanca(bloqueiaSensivel ? "bloqueado" : "sensivel");
    setAvisoMudanca(null);
    const este = ++pedidoAtual.current;
    setErro(null);
    setAjustando(true);
    try {
      const nomes = new Map((await api.listarProjetos()).map((p) => [p.id, p.titulo]));
      const atuais = linhas
        .filter((l) => l.incluir && l.texto.trim())
        .map((l) => ({
          tipo: l.tipo,
          texto: l.texto.trim(),
          ...(l.tipo === "tarefa" && l.projetoId ? { projeto: nomes.get(l.projetoId) } : {}),
          ...(l.tipo === "compromisso" ? { data: l.data, ...(l.hora ? { hora: l.hora } : {}), ...(l.duracaoMin ? { duracaoMin: l.duracaoMin } : {}) } : {}),
        }));
      const o = await api.ajustarOrganizacaoIa(texto, JSON.stringify({ itens: atuais }), mudanca, sensivel);
      if (este !== pedidoAtual.current) return;
      setLinhas(comoLinhas(o.itens));
      setPedidos((ps) => [...ps, mudanca.trim()]);
      setMudanca("");
      setRefeita(true);
    } catch (e) {
      if (este !== pedidoAtual.current) return;
      setErro(e instanceof ErroOrbita ? e.message : String(e));
    } finally {
      if (este === pedidoAtual.current) setAjustando(false);
    }
  };

  const guardarItens = async () => {
    setOcupado(true);
    try {
      const n = await guardarLinhas(linhas);
      terminar(ti.itensGuardados(n));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  const marcadas = linhas.filter((l) => l.incluir && l.texto.trim()).length;

  return (
    <Janela titulo={fase === "conferir" ? ti.conferirTitulo : t.titulo} aberta={aberta} aoFechar={fechar}>
      {fase === "escrever" && (
        <Form className="formulario" onSubmit={(e) => (e.preventDefault(), guardar())}>
          <Campo rotulo={t.campo} valor={texto} aoMudar={setTexto} autoFocus multilinha enterEnvia={!TOQUE} descricao={TOQUE ? (temDitado ? undefined : t.dicaTeclado) : t.dicaEnter} />
          <Aviso>{erro}</Aviso>
          <Segmentado<LugarDeGuardar> rotulo={textos.guardar.em} valor={lugar} aoMudar={setEscolhido} opcoes={visiveis.map((l) => ({ valor: l, nome: textos.secoes[l] }))} />
          {provedor && <p className="texto-suave pequeno">{ti.vaiPara(provedor.nome, provedor.local)}</p>}
          {!provedor && !MODO_WEB && <p className="texto-suave pequeno">{t.atalhoGlobal}</p>}
          <div className="janela-acoes">
            {provedor && (
              <Button className="botao com-icone separado" isDisabled={!texto.trim()} onPress={() => separar()}>
                <Sparkles aria-hidden="true" size="1em" /> {ti.separar}
              </Button>
            )}
            <Button className="botao" onPress={fechar}>{textos.comum.cancelar}</Button>
            <Button className="botao principal" type="submit" isDisabled={!escrito}>{t.guardar}</Button>
          </div>
        </Form>
      )}

      {(fase === "sensivel" || fase === "bloqueado") && provedor && (
        <>
          <Aviso tipo="info">{fase === "sensivel" ? ti.sensivelAviso(provedor.nome) : ti.sensivelBloqueado}</Aviso>
          <div className="janela-acoes">
            <Button className="botao separado" onPress={() => setFase("escrever")}>{ti.voltarTexto}</Button>
            {fase === "sensivel" && <Button className="botao" onPress={() => separar(true)}>{ti.enviarMesmoAssim}</Button>}
            <Button className="botao principal" onPress={() => void guardar("ideias")} autoFocus>{ti.guardarComoIdeia}</Button>
          </div>
        </>
      )}

      {fase === "separando" && provedor && (
        <>
          <p role="status">{ti.separando(provedor.nome)}</p>
          {provedor.local && <p className="texto-suave">{ti.pedindoLocal}</p>}
          <div className="janela-acoes">
            <Button className="botao" onPress={() => (pedidoAtual.current++, setFase("escrever"))}>{textos.comum.cancelar}</Button>
          </div>
        </>
      )}

      {fase === "conferir" && (
        <>
          {refeita && <p className="aviso aviso-info" role="status">{ti.listaRefeita}</p>}
          <ConferirItens linhas={linhas} aoMudar={setLinhas} />
          {provedor && (
            <Form className="conversa-ia" onSubmit={(e) => (e.preventDefault(), pedirMudanca())}>
              {pedidos.length > 0 && (
                <div className="pedidos-feitos">
                  <p className="campo-rotulo">{ti.pedidosFeitos}</p>
                  <ol>
                    {pedidos.map((p, i) => (
                      <li key={i} className="quebra">{p}</li>
                    ))}
                  </ol>
                </div>
              )}
              <Campo rotulo={ti.pedirMudanca} valor={mudanca} aoMudar={(v) => (setMudanca(v), setAvisoMudanca(null))} descricao={ti.pedirMudancaAjuda} maximo={1000} />
              <div className="botoes">
                <Button className="botao com-icone" type="submit" isDisabled={!mudanca.trim() || ajustando}>
                  <Sparkles aria-hidden="true" size="1em" /> {ti.enviarMudanca}
                </Button>
              </div>
              {ajustando && <p role="status" className="texto-suave">{ti.ajustando(provedor.nome)}</p>}
              {avisoMudanca && (
                <>
                  <Aviso tipo="info">{avisoMudanca === "sensivel" ? ti.mudancaSensivel(provedor.nome) : ti.sensivelBloqueado}</Aviso>
                  {avisoMudanca === "sensivel" && (
                    <div className="botoes">
                      <Button className="botao" onPress={() => pedirMudanca(true)}>{ti.enviarMesmoAssim}</Button>
                    </div>
                  )}
                </>
              )}
            </Form>
          )}
          <Aviso>{erro}</Aviso>
          <div className="janela-acoes">
            <Button className="botao separado" onPress={() => setFase("escrever")}>{ti.voltarTexto}</Button>
            <Button className="botao" onPress={fechar}>{ti.descartar}</Button>
            <Button className="botao principal" isDisabled={ocupado || marcadas === 0 || faltando(linhas) !== null} onPress={guardarItens}>
              {ti.guardarItens(marcadas)}
            </Button>
          </div>
        </>
      )}
    </Janela>
  );
}
