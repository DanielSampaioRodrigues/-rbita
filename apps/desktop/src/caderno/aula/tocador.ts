// Ouvir a aula: toca os pedaços em sequência, como se fossem um som só, e conta às telas em
// que hora da aula está. Fica fora das telas, como o gravador.
import { useSyncExternalStore } from "react";
import { api } from "../../api";
import { base64ParaBytes, mimeDaExtensao } from "../../hobbies/midia";
import { gravarPref } from "../ferramentas";
import { duracao, emDe, posDe, posDoToque, trechos, type Aula } from "./aulas";

export const VELOCIDADES = [0.75, 1, 1.25, 1.5, 2];
export interface EstadoTocador {
  cadernoId: string; aula: Aula; tocando: boolean; carregando: boolean;
  /** Ponto da gravação (ms, sem contar as pausas) e quanto ela dura. */
  pos: number; total: number;
  velocidade: number;
  /** Tocar no que está escrito leva ao som (desligado quando a pessoa volta a escrever). */
  toque: boolean;
  erro: boolean;
}

let estado: EstadoTocador | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const por = (p: Partial<EstadoTocador>) => { if (estado) { estado = { ...estado, ...p }; avisar(); } };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useTocador = (): EstadoTocador | null => useSyncExternalStore(assinar, () => estado);
export const tocadorAgora = () => estado;
/** Só um pedaço do estado (a tela não se refaz a cada segundo de som). */
export function useDoTocador<T extends string | number | boolean | null>(ler: (e: EstadoTocador | null) => T): T {
  return useSyncExternalStore(assinar, () => ler(estado));
}

let audio: HTMLAudioElement | null = null;
/** Qual pedaço está no tocador, e o pedido mais novo (um pedido antigo que chega depois não vale). */
let noTocador = -1, pedido = 0;
const enderecos = new Map<string, Promise<string>>();
const SILENCIO = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

function endereco(anexoId: string, nome: string): Promise<string> {
  let e = enderecos.get(anexoId);
  if (!e) {
    e = api.bytesAnexo(anexoId).then((b64) => {
      if (!b64) throw new Error("vazio");
      return URL.createObjectURL(new Blob([base64ParaBytes(b64)], { type: mimeDaExtensao(nome) }));
    });
    enderecos.set(anexoId, e);
    e.catch(() => enderecos.delete(anexoId));
    // Só os últimos ficam na memória.
    if (enderecos.size > 4) { const [k, velho] = enderecos.entries().next().value!; enderecos.delete(k); void velho.then((u) => URL.revokeObjectURL(u), () => {}); }
  }
  return e;
}

function aparelho(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio();
  a.preload = "auto";
  a.addEventListener("timeupdate", () => {
    if (!estado || noTocador < 0 || a.seeking) return;
    const t = trechos(estado.aula)[noTocador];
    if (t) por({ pos: Math.min(t.inicio + t.dura, t.inicio + a.currentTime * 1000) });
  });
  a.addEventListener("ended", () => {
    if (!estado || noTocador < 0) return;
    const ts = trechos(estado.aula), prox = ts[noTocador + 1];
    if (prox && estado.tocando) void irPara(prox.inicio);
    else por({ tocando: false, pos: estado.total });
  });
  // Outro som tomou a vez (ligação, outro aplicativo): a tela mostra que parou.
  a.addEventListener("pause", () => { if (estado?.tocando && !a.ended && noTocador >= 0 && !estado.carregando) por({ tocando: false }); });
  return (audio = a);
}

/** Deixa a aula pronta para ouvir, parada no ponto pedido. */
export function abrirAula(cadernoId: string, aula: Aula, pos = 0): void {
  fecharAula();
  estado = { cadernoId, aula, tocando: false, carregando: false, pos, total: duracao(aula), velocidade: Number(lembrar()) || 1, toque: true, erro: false };
  avisar();
  // Já traz o primeiro pedaço: no iPad, o som só toca se o toque da pessoa achar tudo pronto.
  void preparar(pos);
}
export function fecharAula(): void {
  pedido++;
  noTocador = -1;
  audio?.pause();
  audio?.removeAttribute("src");
  enderecos.forEach((e) => void e.then((u) => URL.revokeObjectURL(u), () => {}));
  enderecos.clear();
  if (estado) { estado = null; avisar(); }
}

const lembrar = (v?: number): string | null => { try { if (v) localStorage.setItem("aula-velocidade", String(v)); return localStorage.getItem("aula-velocidade"); } catch { return null; } };

/** Põe o pedaço certo no tocador, no segundo certo. */
async function preparar(pos: number): Promise<boolean> {
  if (!estado) return false;
  const vez = ++pedido, a = aparelho(), ts = trechos(estado.aula);
  let i = ts.findIndex((t) => pos < t.inicio + t.dura);
  if (i < 0) i = ts.length - 1;
  const t = ts[i];
  if (!t) return false;
  por({ pos, erro: false });
  try {
    if (noTocador !== i) {
      por({ carregando: true });
      noTocador = -1;
      const url = await endereco(t.anexoId, t.nome);
      if (vez !== pedido || !estado) return false;
      a.src = url;
      a.load();
      await new Promise<void>((ok, ruim) => {
        const fim = (f: () => void) => () => { a.removeEventListener("loadedmetadata", bom); a.removeEventListener("error", mau); f(); };
        const bom = fim(ok), mau = fim(() => ruim(new Error("não toca")));
        a.addEventListener("loadedmetadata", bom);
        a.addEventListener("error", mau);
      });
      if (vez !== pedido || !estado) return false;
      noTocador = i;
      const prox = ts[i + 1];
      if (prox) void endereco(prox.anexoId, prox.nome).catch(() => {});
    }
    a.playbackRate = estado.velocidade;
    a.currentTime = Math.max(0, Math.min(pos - t.inicio, t.dura - 50)) / 1000;
    por({ carregando: false });
    return true;
  } catch {
    if (vez === pedido) por({ carregando: false, tocando: false, erro: true });
    return false;
  }
}

async function comecar(): Promise<void> {
  const a = aparelho();
  try { await a.play(); por({ tocando: true }); } catch { por({ tocando: false }); }
}

/** Vai para um ponto da gravação (e segue tocando, se já estava). */
export async function irPara(pos: number, tocar = estado?.tocando ?? false): Promise<void> {
  if (!estado) return;
  const p = Math.max(0, Math.min(pos, estado.total));
  const a = aparelho();
  // No iPad, o som só é liberado dentro do toque: "acorda" o tocador antes de buscar o pedaço.
  if (tocar && noTocador < 0 && !a.src) { a.src = SILENCIO; void a.play().catch(() => {}); }
  if (tocar) por({ tocando: true });
  if (await preparar(p) && tocar) await comecar();
}
export function alternarTocar(): void {
  if (!estado) return;
  if (estado.tocando) { por({ tocando: false }); audio?.pause(); return; }
  void irPara(estado.pos >= estado.total - 200 ? 0 : estado.pos, true);
}
export const pular = (ms: number) => { if (estado) void irPara(estado.pos + ms); };
export function mudarVelocidade(v: number): void {
  lembrar(v);
  if (audio) audio.playbackRate = v;
  por({ velocidade: v });
}
export const ligarToque = (toque: boolean) => { if (estado && estado.toque !== toque) por({ toque }); };

/** Toca o que se ouvia quando algo foi escrito. Devolve false se não foi nesta aula. */
export function ouvirEscrita(em: number): boolean {
  const p = estado ? posDoToque(estado.aula, em) : null;
  if (p === null) return false;
  gravarPref("aula-toque-usado", "1");
  void irPara(p, true);
  return true;
}
/** Enquanto toca, a hora do último item já escrito naquele ponto da aula (o que veio depois fica
 *  mais claro na tela). 0 = parada: tudo normal. Só muda quando a aula passa por outro item. */
export function corteAgora(e: EstadoTocador | null, horas: number[]): number {
  if (!e?.tocando) return 0;
  const agora = emDe(e.aula, e.pos);
  let corte = 1;
  for (const h of horas) if (h <= agora && h > corte) corte = h;
  return corte;
}
/** Foi escrito nesta aula, depois do corte? */
export const depoisDoCorte = (em: number | undefined, corte: number) => !!em && corte > 0 && em > corte && !!estado && posDe(estado.aula, em) !== null;
export const assinarTocador = assinar;
