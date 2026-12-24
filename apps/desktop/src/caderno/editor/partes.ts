// As partes do texto (os títulos), para andar por ele, e em que página a pessoa está.
import type { Editor } from "@tiptap/react";
import { useEffect, useState, type RefObject } from "react";
import { paginaDe } from "./paginas";
import { numerosDosTitulos } from "./titulos";

export interface ParteDoTexto { pos: number; texto: string; nivel: number; numero?: string; pagina: number }

export function partesDoTexto(editor: Editor): ParteDoTexto[] {
  const { doc } = editor.state;
  const numeros = editor.storage.paginas?.config.numerarTitulos ? new Map(numerosDosTitulos(doc).map((n) => [n.pos, n.numero])) : null;
  const saida: ParteDoTexto[] = [];
  doc.descendants((n, pos) => {
    if (n.type.name === "folhaInteira" || n.type.name === "sumario") return false;
    if (n.type.name !== "heading") return !n.isTextblock;
    const texto = n.textContent.trim(), numero = numeros?.get(pos);
    if (texto) saida.push({ pos, texto, nivel: n.attrs.estilo === "titulo" ? 0 : Number(n.attrs.level) || 1, pagina: paginaDe(editor.state, pos), ...(numero ? { numero } : {}) });
    return false;
  });
  return saida;
}
/** A parte em que uma posição está (a última que começa antes dela), ou -1. */
export function parteEm(partes: ParteDoTexto[], pos: number): number {
  let i = -1;
  partes.forEach((p, k) => { if (p.pos <= pos) i = k; });
  return i;
}

export interface OndeNoTexto { pagina: number; total: number; /** Posição do texto no alto da tela. */ pos: number }

/** O que está à vista: a página do meio da tela e a posição do texto que está no alto. */
export function useOndeNoTexto(editor: Editor | null, rolagem: RefObject<HTMLElement | null>, corrida: boolean): OndeNoTexto {
  const [onde, setOnde] = useState<OndeNoTexto>({ pagina: 1, total: 1, pos: 0 });
  useEffect(() => {
    const el = rolagem.current;
    if (!el || !editor) return;
    let quadro = 0;
    const ver = () => {
      quadro = 0;
      if (editor.isDestroyed) return;
      const r = el.getBoundingClientRect(), meio = r.top + r.height / 2;
      const marcas = [...el.querySelectorAll<HTMLElement>(".doc-marca")];
      let pagina = 1;
      marcas.forEach((m, i) => { if (m.getBoundingClientRect().top <= meio) pagina = i + 1; });
      const texto = editor.view.dom.getBoundingClientRect();
      const pos = el.scrollTop < 8 ? 0 : editor.view.posAtCoords({ left: texto.left + texto.width / 2, top: Math.max(r.top + 12, texto.top + 2) })?.pos ?? 0;
      const total = Math.max(1, marcas.length);
      setOnde((o) => (o.pagina === pagina && o.total === total && o.pos === pos ? o : { pagina, total, pos }));
    };
    const pedir = () => { quadro ||= requestAnimationFrame(ver); };
    pedir();
    el.addEventListener("scroll", pedir, { passive: true });
    editor.on("transaction", pedir);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(pedir);
    ro?.observe(el);
    ro?.observe(editor.view.dom);
    return () => { cancelAnimationFrame(quadro); el.removeEventListener("scroll", pedir); editor.off("transaction", pedir); ro?.disconnect(); };
  }, [editor, rolagem, corrida]);
  return onde;
}

/** Rola até uma posição do texto, com uma folga em cima. */
export function rolarAte(editor: Editor, rolagem: HTMLElement, pos: number) {
  const p = Math.min(Math.max(0, pos), editor.state.doc.content.size);
  try {
    const y = editor.view.coordsAtPos(p).top - rolagem.getBoundingClientRect().top;
    rolagem.scrollTop = Math.max(0, rolagem.scrollTop + y - 24);
  } catch { /* a posição não existe mais */ }
}
