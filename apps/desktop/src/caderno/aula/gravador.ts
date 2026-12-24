// O gravador da aula. Fica fora das telas: a gravação continua se a pessoa for para outra
// parte do Órbita, e uma faixa sempre mostra que está gravando.
//
// - Grava em pedaços de 3 minutos (`PEDACO_MS`). O próximo começa antes de o anterior
//   fechar, para não perder fala na emenda. Cada pedaço vai para o cofre assim que fecha.
// - Pausar solta o microfone de verdade (a luz do aparelho apaga).
// - Se um pedaço não couber no cofre, ele espera na memória e tenta de novo no próximo.
import { useSyncExternalStore } from "react";
import { api, noApp } from "../../api";
import { avisarMudanca } from "../../dados";
import { bytesParaBase64, escolherMimeAudio, extensaoDoMime, motivoErroMic } from "../../hobbies/midia";
import { chaveAulas, chaveFalas, duracao, lerAulas, type Aula, type TipoMarca } from "./aulas";

export const PEDACO_MS = 3 * 60_000;
/** Voz de aula fica clara com isto, e uma hora ocupa cerca de 14 MB. */
const BITS = 32_000;
/** Abaixo disto por 20 segundos, o microfone quase não está ouvindo. */
const QUASE_NADA = 0.0035;

export type FaseGravador = "pedindo" | "gravando" | "pausada" | "parou" | "guardando";
export interface EstadoGravador {
  fase: FaseGravador; cadernoId: string; cadernoNome: string; aula: Aula;
  /** O que já está em pedaços fechados (ms) e quando o pedaço de agora começou. */
  corrido: number; desde: number | null;
  /** O microfone quase não ouve nada. */
  baixo: boolean;
  /** Um pedaço ainda não foi guardado (e por quê). */
  falha: string | null;
}
export type FalhaMic = "negado" | "semMic" | "ocupado" | "semSuporte";

let estado: EstadoGravador | null = null;
let ultima: { cadernoId: string; aula: Aula } | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const por = (p: Partial<EstadoGravador>) => { if (estado) { estado = { ...estado, ...p }; avisar(); } };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useGravador = (): EstadoGravador | null => useSyncExternalStore(assinar, () => estado);
export const gravadorAgora = () => estado;
/** A aula que acabou de ser guardada (a faixa oferece ouvir). */
export const useAulaGuardada = () => useSyncExternalStore(assinar, () => ultima);
export const esquecerGuardada = () => { ultima = null; avisar(); };

let cadernoNaTela = "";
/** Diz qual caderno está aberto: só o que é escrito nele, durante a gravação dele, guarda a hora. */
export function cadernoAberto(id: string): () => void {
  cadernoNaTela = id;
  avisar();
  return () => { if (cadernoNaTela === id) { cadernoNaTela = ""; avisar(); } };
}
/** Está gravando um caderno que não é o da tela? (o aviso de fora aparece) */
export const useGravandoFora = () => useSyncExternalStore(assinar, () => !!estado && estado.cadernoId !== cadernoNaTela);
/** A hora para pôr no que está sendo escrito, ou null se a aula deste caderno não está gravando. */
export const horaDaAula = (): number | null => (estado?.fase === "gravando" && estado.cadernoId === cadernoNaTela ? Date.now() : null);

// ---------- A lista das aulas ----------

let fila: Promise<unknown> = Promise.resolve();
/** Muda a lista de um caderno, uma mudança por vez. */
export function mudarAulas(cadernoId: string, mudar: (l: Aula[]) => Aula[]): Promise<Aula[]> {
  const vez = fila.then(async () => {
    const nova = mudar(lerAulas(await api.lerValor(chaveAulas(cadernoId))));
    if (nova.length) await api.gravarValor(chaveAulas(cadernoId), nova);
    else await api.apagarValor(chaveAulas(cadernoId));
    return nova;
  });
  fila = vez.catch(() => {});
  return vez;
}
export const guardarAula = (cadernoId: string, aula: Aula) =>
  mudarAulas(cadernoId, (l) => (l.some((a) => a.id === aula.id) ? l.map((a) => (a.id === aula.id ? { ...aula, nome: a.nome || aula.nome } : a)) : [...l, aula]));

/** O caderno foi apagado: o som dele sai do cofre de vez (é o que mais ocupa espaço). */
export async function apagarAulasDo(cadernoId: string): Promise<void> {
  if (estado?.cadernoId === cadernoId) await pararAula();
  const aulas = lerAulas(await api.lerValor(chaveAulas(cadernoId)));
  for (const a of aulas) {
    for (const p of a.pedacos) await api.excluirAnexo(p.anexoId).catch(() => {});
    await api.apagarValor(chaveFalas(a.id)).catch(() => {});
  }
  if (aulas.length) await api.apagarValor(chaveAulas(cadernoId));
}

// ---------- O microfone ----------

interface Pedaco { mr: MediaRecorder; de: number; t0: number; partes: Blob[] }
interface Pronto { blob: Blob; de: number; dura: number }
let fluxo: MediaStream | null = null;
let atual: Pedaco | null = null;
let troca: ReturnType<typeof setTimeout> | undefined;
let escuta: { ctx: AudioContext; id: ReturnType<typeof setInterval> } | null = null;
let tela: { release: () => Promise<void> } | null = null;
let porGuardar: Pronto[] = [];
/** O som já entrou no cofre, mas a lista das aulas ainda não. */
let listaAtrasada = false;
let guardando: Promise<void> = Promise.resolve();
let soltarJanela: (() => void) | null = null;

export class ErroMic extends Error { constructor(public motivo: FalhaMic) { super(motivo); } }

async function abrirMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new ErroMic("semSuporte");
  try {
    // Sala de aula: a voz vem de longe. Cortar "ruído" cortaria a fala; aumentar o volume ajuda.
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
  } catch (e) {
    const m = motivoErroMic(e);
    throw new ErroMic(m === "negado" || m === "semMic" || m === "ocupado" ? m : "semSuporte");
  }
}

function novoPedaco(): Pedaco {
  const mime = escolherMimeAudio(typeof MediaRecorder.isTypeSupported === "function" ? (m) => MediaRecorder.isTypeSupported(m) : undefined);
  const mr = new MediaRecorder(fluxo!, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: BITS });
  const p: Pedaco = { mr, de: Date.now(), t0: performance.now(), partes: [] };
  mr.ondataavailable = (e) => { if (e.data?.size) p.partes.push(e.data); };
  mr.onerror = () => void caiu();
  mr.start();
  return p;
}

/** Fecha um pedaço e entrega para guardar. Resolve quando o som já saiu do gravador. */
function fecharPedaco(p: Pedaco): Promise<void> {
  const dura = Math.round(performance.now() - p.t0);
  return new Promise((ok) => {
    let feito = false;
    const fim = () => {
      if (feito) return;
      feito = true;
      const blob = new Blob(p.partes, { type: p.mr.mimeType || p.partes[0]?.type || "audio/webm" });
      if (blob.size && dura > 300) porGuardar.push({ blob, de: p.de, dura });
      ok();
    };
    p.mr.onstop = fim;
    if (p.mr.state === "inactive") fim();
    else { try { p.mr.stop(); } catch { fim(); } }
    setTimeout(fim, 4000); // o gravador que não responde não segura a aula
  });
}

/** Leva para o cofre o que está esperando, em ordem. O que falhar fica para a próxima. */
function guardarEspera(): Promise<void> {
  guardando = guardando.then(async () => {
    while ((porGuardar.length || listaAtrasada) && estado) {
      const p = porGuardar[0], { cadernoId } = estado;
      try {
        if (listaAtrasada) { await guardarAula(cadernoId, estado.aula); listaAtrasada = false; continue; }
        const b64 = bytesParaBase64(new Uint8Array(await p.blob.arrayBuffer()));
        const nome = `aula-${new Date(p.de).toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${extensaoDoMime(p.blob.type)}`;
        const anexo = await api.anexarBytes(cadernoId, nome, b64);
        if (!estado) return;
        const aula: Aula = { ...estado.aula, pedacos: [...estado.aula.pedacos, { anexoId: anexo.id, nome, de: p.de, dura: p.dura, bytes: p.blob.size }].sort((a, b) => a.de - b.de) };
        porGuardar.shift();
        listaAtrasada = true;
        por({ aula, falha: null });
      } catch (e) {
        por({ falha: e instanceof Error ? e.message : String(e) });
        return;
      }
    }
  });
  return guardando;
}

/** Troca de pedaço sem parar de gravar: o novo começa e só então o anterior fecha. */
async function trocarPedaco() {
  if (estado?.fase !== "gravando" || !atual) return;
  const velho = atual;
  try { atual = novoPedaco(); } catch { return void caiu(); }
  const fechou = fecharPedaco(velho);
  por({ corrido: estado.corrido + Math.round(performance.now() - velho.t0), desde: Date.now() });
  armarTroca();
  await fechou;
  await guardarEspera();
}
const armarTroca = () => { clearTimeout(troca); troca = setTimeout(() => void trocarPedaco(), PEDACO_MS); };

/** Confere, uma vez por segundo, se o microfone está ouvindo alguma coisa. */
function escutar() {
  try {
    const ctx = new AudioContext(), an = ctx.createAnalyser(), v = new Float32Array(an.fftSize);
    ctx.createMediaStreamSource(fluxo!).connect(an);
    let quietos = 0;
    escuta = {
      ctx, id: setInterval(() => {
        if (ctx.state !== "running") return;
        an.getFloatTimeDomainData(v);
        let s = 0;
        for (const x of v) s += x * x;
        quietos = Math.sqrt(s / v.length) < QUASE_NADA ? quietos + 1 : 0;
        if ((quietos >= 20) !== estado?.baixo) por({ baixo: quietos >= 20 });
      }, 1000),
    };
  } catch { /* sem medidor, só não avisa */ }
}

async function manterTela(ligar: boolean) {
  try {
    if (ligar && !tela) tela = await (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null;
    else if (!ligar) { const t = tela; tela = null; await t?.release(); }
  } catch { /* a tela pode apagar; a gravação segue */ }
}

function soltarMic() {
  clearTimeout(troca);
  if (escuta) { clearInterval(escuta.id); void escuta.ctx.close().catch(() => {}); escuta = null; }
  fluxo?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  fluxo = null;
  void manterTela(false);
}

/** Fecha o pedaço de agora e solta o microfone. */
async function encerrarPedaco(fase: FaseGravador) {
  const p = atual;
  atual = null;
  if (p && estado) por({ fase, corrido: estado.corrido + Math.round(performance.now() - p.t0), desde: null, baixo: false });
  else por({ fase, desde: null, baixo: false });
  if (p) await fecharPedaco(p);
  soltarMic();
  await guardarEspera();
}

/** O aparelho cortou o microfone (tela apagada, ligação, outro aplicativo). O que já foi dito fica. */
const caiu = async () => { if (estado?.fase === "gravando") await encerrarPedaco("parou"); };

async function ligarPedaco() {
  fluxo = await abrirMic();
  if (!estado) { soltarMic(); return; }
  fluxo.getTracks().forEach((t) => { t.onended = () => void caiu(); });
  try { atual = novoPedaco(); } catch { soltarMic(); throw new ErroMic("semSuporte"); }
  por({ fase: "gravando", desde: Date.now() });
  armarTroca();
  escutar();
  void manterTela(true);
}

/** Ao esconder o Órbita, guarda logo o que já foi dito; ao voltar, confere se ainda grava. */
const aoTrocarDeTela = () => {
  if (estado?.fase !== "gravando") return;
  if (document.visibilityState === "hidden") { if (atual && performance.now() - atual.t0 > 10_000) void trocarPedaco(); return; }
  tela = null;
  void manterTela(true);
  if (!atual || atual.mr.state === "inactive" || fluxo?.getTracks().every((t) => t.readyState === "ended")) void caiu();
};
const aoSairDaPagina = (e: BeforeUnloadEvent) => { if (estado && !noApp) e.preventDefault(); };

async function vigiar() {
  document.addEventListener("visibilitychange", aoTrocarDeTela);
  window.addEventListener("beforeunload", aoSairDaPagina);
  if (!noApp) return;
  // No Windows, fechar a janela guarda a aula antes. Com o ícone perto do relógio, a janela só se esconde e a gravação segue.
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const parar = await getCurrentWindow().onCloseRequested(async (e) => {
    if (await api.bandejaLigada().catch(() => false)) { e.preventDefault(); return; }
    await pararAula();
  });
  if (estado) soltarJanela = parar; else parar();
}
function desvigiar() {
  document.removeEventListener("visibilitychange", aoTrocarDeTela);
  window.removeEventListener("beforeunload", aoSairDaPagina);
  soltarJanela?.();
  soltarJanela = null;
}

// ---------- O que as telas pedem ----------

/** Começa a gravar. Lança `ErroMic` se o microfone não abrir. */
export async function comecarAula(caderno: { id: string; nome: string }, nome: string): Promise<void> {
  if (estado) return;
  porGuardar = [];
  listaAtrasada = false;
  ultima = null;
  estado = { fase: "pedindo", cadernoId: caderno.id, cadernoNome: caderno.nome, aula: { id: crypto.randomUUID(), nome, criadaEm: Date.now(), pedacos: [], marcas: [] }, corrido: 0, desde: null, baixo: false, falha: null };
  avisar();
  try { await ligarPedaco(); } catch (e) { estado = null; avisar(); throw e; }
  void vigiar();
}

export const pausarAula = () => (estado?.fase === "gravando" ? encerrarPedaco("pausada") : Promise.resolve());

/** Volta a gravar depois de uma pausa (ou de o aparelho ter cortado). */
export async function seguirAula(): Promise<void> {
  if (!estado || (estado.fase !== "pausada" && estado.fase !== "parou")) return;
  const antes = estado.fase;
  por({ fase: "pedindo" });
  try { await ligarPedaco(); } catch (e) { por({ fase: antes }); throw e; }
}

/** Para e guarda. Devolve a aula, ou null se nada foi gravado. Se um pedaço não couber no
 *  cofre, a aula continua aberta (com `falha`), para tentar de novo. */
export async function pararAula(): Promise<Aula | null> {
  if (!estado || estado.fase === "pedindo") return null;
  await encerrarPedaco("guardando");
  if (!estado) return null;
  if (porGuardar.length || listaAtrasada) { por({ fase: "parou" }); return null; }
  const { aula, cadernoId } = estado;
  estado = null;
  desvigiar();
  if (duracao(aula)) ultima = { cadernoId, aula };
  avisar();
  avisarMudanca();
  return duracao(aula) ? aula : null;
}

/** Desiste do que não coube no cofre (o que já foi guardado fica). */
export async function largarAula(): Promise<void> {
  porGuardar = [];
  await pararAula();
}

/** "Importante" ou "Não entendi": guarda o momento de agora. */
export async function marcarAula(tipo: TipoMarca): Promise<void> {
  if (!estado) return;
  por({ aula: { ...estado.aula, marcas: [...estado.aula.marcas, { em: Date.now(), tipo }] } });
  if (estado.aula.pedacos.length) await guardarAula(estado.cadernoId, estado.aula).catch(() => {});
}
