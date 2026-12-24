// Versão de navegador: uma aba de cada vez. O banco inteiro fica na memória da aba e é gravado
// de uma vez; com duas abas abertas, a última a gravar apagaria o que a outra escreveu.
//
// Quem está com a vez segura uma trava do navegador (Web Locks). Outra aba que abre vê uma tela
// calma e escolhe "Usar nesta aba": a primeira guarda tudo, solta a trava e fica de lado.
// Se a primeira não responde (o iPad congela abas no fundo), a trava é tomada, e a marca de dona
// dentro do banco (cofreWeb.ts) impede a antiga de gravar por cima quando acordar.
import { useSyncExternalStore } from "react";
import { assumirBanco } from "./cofreWeb";

const TRAVA = "orbita-dados", CANAL = "orbita-abas", ASSUMIR = "orbita-assumir";
/** conferindo: ainda não se sabe; minha: esta aba usa os dados; outra: outra aba já usava; cedida: esta usava e passou a vez. */
export type Vez = "conferindo" | "minha" | "outra" | "cedida";

let vez: Vez = "conferindo";
let soltar: (() => void) | null = null;
let guardarTudo: () => Promise<void> = async () => {};
const ouvintes = new Set<() => void>();
const mudar = (v: Vez) => { vez = v; ouvintes.forEach((o) => o()); };
const canal = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CANAL);
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** O que fazer para não perder nada antes de passar a vez (modoWeb registra o "guardar agora"). */
export function aoCeder(f: () => Promise<void>) { guardarTudo = f; }

/** Outra aba tomou a vez: para de usar os dados aqui. */
export function perderAVez() { if (vez === "minha") mudar("cedida"); }

/** Pede a trava. Resolve quando ela vem (true) ou quando não vem (false). */
function pegar(como: "se-livre" | "esperar" | "tomar"): Promise<boolean> {
  return new Promise((ok) => {
    let veio = false;
    const segurar = async (trava: Lock | null) => {
      if (!trava) return ok(false);
      veio = true;
      ok(true);
      await new Promise<void>((fim) => { soltar = fim; });
    };
    const desistir = new AbortController();
    const relogio = como === "esperar" ? setTimeout(() => !veio && desistir.abort(), 4000) : undefined;
    navigator.locks.request(TRAVA, como === "se-livre" ? { ifAvailable: true } : como === "tomar" ? { steal: true } : { signal: desistir.signal }, segurar)
      .catch(() => { if (veio) perderAVez(); else ok(false); })
      .finally(() => clearTimeout(relogio));
  });
}

/** Começa a conferir a vez. Chamado uma vez, antes do primeiro desenho. */
export async function conferirVez(): Promise<void> {
  let assumir = false;
  try { assumir = sessionStorage.getItem(ASSUMIR) === "1"; sessionStorage.removeItem(ASSUMIR); } catch { /* sem armazenamento: só confere */ }
  if (canal) canal.onmessage = async (e: MessageEvent) => {
    if (e.data !== "passar" || vez !== "minha") return;
    mudar("cedida"); // as telas saem e gravam o que estava sendo escrito
    await espera(250);
    await guardarTudo().catch(() => {});
    soltar?.();
  };
  let tenho = true;
  if (navigator.locks) {
    if (assumir) {
      canal?.postMessage("passar");
      tenho = (await pegar("esperar")) || (await pegar("tomar"));
    } else tenho = await pegar("se-livre");
  }
  if (!tenho) return mudar("outra");
  // Sem espaço nem para a marca: segue assim mesmo, e o aviso de "não está conseguindo guardar" explica.
  await assumirBanco().catch((e) => console.error("Órbita: não consegui marcar esta aba", e));
  mudar("minha");
}

/** "Usar nesta aba": recomeça a tela com os dados mais novos, depois que a outra aba guardar tudo. */
export function usarNestaAba() {
  try { sessionStorage.setItem(ASSUMIR, "1"); } catch { /* recarrega assim mesmo */ }
  location.reload();
}

export const useVez = () => useSyncExternalStore((o) => { ouvintes.add(o); return () => ouvintes.delete(o); }, () => vez);
