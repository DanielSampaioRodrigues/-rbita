// As ferramentas do caderno: nomes, grupos e as escolhas guardadas neste aparelho.
import type { Ferramenta, TipoForma } from "@orbita/caderno";

/** As de traço (do motor) mais texto, nota adesiva, formas, seta, as duas de selecionar e o laser. */
export type FerramentaUI = Ferramenta | "texto" | "nota" | "forma" | "seta" | "laco" | "selecao" | "laser" | "fita";

/** As quatro de escrever dividem um lugar só na margem; a escolha entre elas fica no balão. */
export const ESCRITAS = ["caneta", "lapis", "pincel", "marcatexto"] as const;
export type Escrita = (typeof ESCRITAS)[number];
export const ehEscrita = (f: FerramentaUI): f is Escrita => (ESCRITAS as readonly string[]).includes(f);

/** O lugar da margem que cada ferramenta ocupa. Formas e laser moram no estojo. */
export type GrupoFerramenta = "escrita" | "borracha" | "selecionar" | "texto" | "forma" | "laser" | "fita";
export const grupoDe = (f: FerramentaUI): GrupoFerramenta =>
  ehEscrita(f) ? "escrita" : f === "seta" ? "forma" : f === "nota" ? "texto" : f === "laco" || f === "selecao" ? "selecionar" : (f as GrupoFerramenta);

/** Modo da borracha: come só o pedaço tocado, ou apaga o objeto inteiro. */
export type ModoBorracha = "pedaco" | "objeto";

/** Formas oferecidas no estojo (a seta é ferramenta própria, e aparece junto). */
export const FORMAS = ["retangulo", "elipse", "triangulo", "reta", "losango", "estrela"] as const satisfies readonly TipoForma[];

/** Preferências do caderno no armazenamento local (sem quebrar se faltar). */
export function lerPref(chave: string): string | null {
  try { return localStorage.getItem(chave); } catch { return null; }
}
export function gravarPref(chave: string, valor: string) {
  try { localStorage.setItem(chave, valor); } catch { /* ignora */ }
}

/** As três tintas à mão na margem e qual delas está em uso. O marca-texto tem as dele. */
export interface TintasAMao { cores: string[]; atual: number }
const TINTAS_PADRAO: Record<"tinta" | "marca", TintasAMao> = {
  tinta: { cores: ["#1f2937", "#3c5c8c", "#a5563c"], atual: 0 },
  marca: { cores: ["#f2c230", "#8fc479", "#ee9ab0"], atual: 0 },
};
const COR = /^#[0-9a-fA-F]{6}$/;
export function lerTintas(qual: "tinta" | "marca"): TintasAMao {
  try {
    const v = JSON.parse(lerPref(`caderno-tintas-${qual}`) || "null");
    if (v && Array.isArray(v.cores) && v.cores.length === 3 && v.cores.every((c: unknown) => typeof c === "string" && COR.test(c)) && [0, 1, 2].includes(v.atual)) return { cores: v.cores, atual: v.atual };
  } catch { /* padrão */ }
  return TINTAS_PADRAO[qual];
}
export const gravarTintas = (qual: "tinta" | "marca", t: TintasAMao) => gravarPref(`caderno-tintas-${qual}`, JSON.stringify(t));
/** Escolher uma cor: se ela já está à mão, passa a ser a atual; senão, entra no lugar da que estava em uso. */
export function comCor(t: TintasAMao, cor: string): TintasAMao {
  const i = t.cores.findIndex((c) => c.toLowerCase() === cor.toLowerCase());
  return i >= 0 ? { ...t, atual: i } : { cores: t.cores.map((c, k) => (k === t.atual ? cor : c)), atual: t.atual };
}
