/** Só vale a pena desenhar o que está perto da tela: um caderno de 100 páginas tem dezenas de milhares de traços,
 *  e desenhar tudo ao abrir parava o iPad. A folha fica no lugar, do tamanho certo; os traços entram antes de aparecer. */

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Uma tela e meia de folga para cada lado: rolando no ritmo normal, ninguém vê a folha vazia. */
const FOLGA = "150%";

type Aviso = (perto: boolean) => void;

/** Uma folha por quadro da tela, a mais central primeiro: as páginas vão aparecendo e nada trava no meio. */
const fila: Aviso[] = [];
let andando = 0;
function andar() {
  fila.shift()?.(true);
  andando = fila.length ? requestAnimationFrame(andar) : 0;
}
function sairDaFila(a: Aviso) {
  const i = fila.indexOf(a);
  if (i >= 0) fila.splice(i, 1);
}

interface Vigia { olho: IntersectionObserver; avisos: Map<Element, Aviso> }
const vigias = new WeakMap<Element | Document, Vigia>();

/** Quem rola este elemento. A folga só vale contada a partir de quem rola, não da janela. */
function quemRola(el: Element): Element | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(p);
    if (/auto|scroll/.test(overflowX + overflowY)) return p;
  }
  return null;
}

/** Distância do meio do elemento ao meio de quem rola. */
function doMeio({ rootBounds: r, boundingClientRect: q }: IntersectionObserverEntry): number {
  return r ? Math.abs(q.top + q.height / 2 - r.top - r.height / 2) + Math.abs(q.left + q.width / 2 - r.left - r.width / 2) : 0;
}

function vigiar(el: Element, aviso: Aviso): () => void {
  const raiz = quemRola(el), chave = raiz ?? document;
  let v = vigias.get(chave);
  if (!v) {
    const avisos: Vigia["avisos"] = new Map();
    const olho = new IntersectionObserver((l) => {
      for (const e of l.sort((a, b) => doMeio(a) - doMeio(b))) {
        const a = avisos.get(e.target);
        if (!a) continue;
        sairDaFila(a);
        if (e.isIntersecting) fila.push(a);
        else a(false);
      }
      if (fila.length && !andando) andando = requestAnimationFrame(andar);
    }, { root: raiz, rootMargin: FOLGA });
    v = { avisos, olho };
    vigias.set(chave, v);
  }
  const { olho, avisos } = v;
  avisos.set(el, aviso);
  olho.observe(el);
  return () => { olho.unobserve(el); avisos.delete(el); sairDaFila(aviso); if (!avisos.size) { olho.disconnect(); if (vigias.get(chave)?.olho === olho) vigias.delete(chave); } };
}

/** `sempre`: desenha de qualquer jeito (exportar, por exemplo, usa a página fora da tela). */
export function usePerto(ref: RefObject<Element | null>, sempre = false): boolean {
  const semVigia = sempre || typeof IntersectionObserver === "undefined";
  const [perto, setPerto] = useState(semVigia);
  useLayoutEffect(() => {
    const el = ref.current;
    if (semVigia || !el) return;
    return vigiar(el, (p) => setPerto(p));
  }, [ref, semVigia]);
  return semVigia || perto;
}

/** Já esteve perto alguma vez: para o que é caro montar e não pode sumir depois (o editor de texto da página). */
export function useJaEstevePerto(perto: boolean): boolean {
  const ja = useRef(perto);
  if (perto) ja.current = true;
  return ja.current;
}
