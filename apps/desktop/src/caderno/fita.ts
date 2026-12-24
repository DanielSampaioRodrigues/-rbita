// A fita de estudo: cobre a resposta, e um toque mostra. Quais estão levantadas não vai para o
// caderno: ao abrir de novo, tudo volta coberto, pronto para treinar. No desenho a fita é uma
// forma; no texto, uma marca (ver editor/coberto.ts).
import type { Elemento, Forma } from "@orbita/caderno";
import { useSyncExternalStore } from "react";

const levantadas = new Set<string>();
let vez = 0;
const ouvintes = new Set<() => void>();
const avisar = () => { vez++; ouvintes.forEach((f) => f()); };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

export type Fita = Forma & { fita: true };
export const ehFita = (e: Elemento): e is Fita => e.tipo === "forma" && !!e.fita;
export const fitaLevantada = (id: string) => levantadas.has(id);
export const useFitas = () => useSyncExternalStore(assinar, () => vez);
export function alternarFita(id: string): void { if (!levantadas.delete(id)) levantadas.add(id); avisar(); }

/** Quem mostra ou cobre as fitas do texto (cada editor aberto se inscreve). */
const textos = new Set<(mostrar: boolean) => void>();
export const ouvirTodas = (f: (mostrar: boolean) => void) => { textos.add(f); return () => { textos.delete(f); }; };
export function mostrarTodas(mostrar: boolean, ids: string[]): void {
  ids.forEach((id) => (mostrar ? levantadas.add(id) : levantadas.delete(id)));
  textos.forEach((f) => f(mostrar));
  avisar();
}

/** Altura da fita quando a pessoa só passa por cima de uma linha (px de referência). */
const FAIXA = 38;
export const COR_FITA = "#d3b183";
/** Do arrasto à fita: quase reto vira uma faixa na altura da linha; na diagonal, cobre o bloco todo. */
export function fitaDoArrasto(f: Forma): Fita {
  const x1 = Math.min(f.x1, f.x2), x2 = Math.max(f.x1, f.x2);
  const alto = Math.abs(f.y2 - f.y1);
  const meio = (f.y1 + f.y2) / 2;
  return { ...f, forma: "retangulo", fita: true, x1, x2, y1: alto < FAIXA ? meio - FAIXA / 2 : Math.min(f.y1, f.y2), y2: alto < FAIXA ? meio + FAIXA / 2 : Math.max(f.y1, f.y2) };
}

let ultimoToque = 0;
/** Toque num ponto da folha com uma fita do texto embaixo (o desenho fica por cima do texto e
 *  recebe o toque no lugar dele). Devolve true se havia fita ali. */
export function tocarFitaDoTexto(x: number, y: number): boolean {
  const el = document.elementsFromPoint(x, y).find((n) => n instanceof HTMLElement && n.closest("[data-coberto]"));
  if (!el) return false;
  // O mesmo toque pode chegar duas vezes (pela caneta e pelo clique).
  if (Date.now() - ultimoToque > 400) { ultimoToque = Date.now(); el.dispatchEvent(new CustomEvent("fita-toque", { bubbles: true })); }
  return true;
}
