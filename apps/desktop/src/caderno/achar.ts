// Ir até o que a procura achou: guarda o pedido até o caderno abrir, acha as palavras na tela e
// as marca por uns segundos (sem mexer no texto nem na seleção).
import { useEffect, useRef } from "react";
import type { AchadoCaderno } from "../api";

let pedido: AchadoCaderno | null = null;
const ouvintes = new Set<() => void>();

export function pedirAchado(a: AchadoCaderno): void { pedido = a; ouvintes.forEach((f) => f()); }
/** O achado que espera por este caderno. */
export const achadoDe = (cadernoId: string) => (pedido?.cadernoId === cadernoId ? pedido : null);
export function achadoVisto(a: AchadoCaderno): void { if (pedido === a) pedido = null; }

/** Chama `ir` quando há um achado para este caderno: ao abrir, ou com ele já aberto. */
export function useAchado(cadernoId: string, pronto: boolean, ir: (a: AchadoCaderno) => void): void {
  const f = useRef(ir);
  f.current = ir;
  useEffect(() => {
    if (!pronto) return;
    const ver = () => { const a = achadoDe(cadernoId); if (a && !a.aulaId) { achadoVisto(a); f.current(a); } };
    ver();
    ouvintes.add(ver);
    return () => { ouvintes.delete(ver); };
  }, [cadernoId, pronto]);
}
export const ouvirAchado = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

/** O pedaço da tela em que as palavras estão (mesmo com um negrito no meio). */
export function faixaNoTexto(raiz: Element, palavras: string): Range | null {
  if (!palavras) return null;
  const nos: { no: Text; de: number }[] = [];
  let tudo = "";
  const anda = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = anda.nextNode() as Text | null; n; n = anda.nextNode() as Text | null) { nos.push({ no: n, de: tudo.length }); tudo += n.data.replace(/\s/g, " "); }
  const i = tudo.indexOf(palavras);
  if (i < 0) return null;
  const em = (pos: number, fim: boolean) => { let k = nos.length - 1; while (k > 0 && (fim ? nos[k].de >= pos : nos[k].de > pos)) k--; return [nos[k].no, Math.min(pos - nos[k].de, nos[k].no.length)] as const; };
  const r = document.createRange();
  r.setStart(...em(i, false));
  r.setEnd(...em(i + palavras.length, true));
  return r;
}

let apagar: (() => void) | null = null;
/** Marca as palavras até a pessoa mexer (ou por alguns segundos). */
export function marcarNaTela(r: Range): void {
  apagar?.();
  const lugar = typeof CSS !== "undefined" ? CSS.highlights : undefined;
  if (!lugar || typeof Highlight === "undefined") return;
  lugar.set("achado", new Highlight(r));
  const fim = () => { lugar.delete("achado"); clearTimeout(id); window.removeEventListener("keydown", fim); apagar = null; };
  const id = setTimeout(fim, 9000);
  window.addEventListener("keydown", fim);
  apagar = fim;
}

/** Espera a página desenhar, traz as palavras para a tela e marca. */
export async function mostrarAchado(rolagem: () => HTMLElement | null, raiz: () => Element | null, a: AchadoCaderno, valeAinda: () => boolean = () => true): Promise<boolean> {
  for (let vez = 0; vez < 40; vez++) {
    await new Promise((ok) => setTimeout(ok, vez ? 100 : 40));
    if (!valeAinda()) return false;
    const el = raiz(), rol = rolagem(), r = el && rol ? faixaNoTexto(el, a.achado) : null;
    if (!r || !rol) continue;
    const c = r.getBoundingClientRect(), f = rol.getBoundingClientRect();
    if (!c.width && !c.height) continue;
    if (c.top < f.top + 24 || c.bottom > f.bottom - 60) rol.scrollTop += c.top - f.top - f.height * 0.35;
    if (c.left < f.left + 24 || c.right > f.right - 24) rol.scrollLeft += c.left - f.left - f.width * 0.35;
    marcarNaTela(r);
    return true;
  }
  return false;
}
