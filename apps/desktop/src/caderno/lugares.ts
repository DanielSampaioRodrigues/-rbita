// Lugares do quadro infinito: pedaços guardados com nome, para voltar a eles com um toque.
// Ficam no papel da página do quadro (vão junto na cópia de segurança). Tudo puro.
import { type Elemento } from "@orbita/caderno";
import { limitesDoElemento, type MedidaTexto } from "./edicao";

/** Um retângulo do quadro, em unidades do quadro. */
export interface Area { x: number; y: number; w: number; h: number }
export interface Lugar extends Area { id: string; nome: string }

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const ehArea = (v: unknown): v is Area => { const a = v as Partial<Area> | null; return !!a && typeof a === "object" && num(a.x) && num(a.y) && num(a.w) && num(a.h) && a.w > 0 && a.h > 0; };

export function lugaresDe(papel: unknown): Lugar[] {
  const l = (papel as { lugares?: unknown } | null | undefined)?.lugares;
  return Array.isArray(l) ? l.filter((x): x is Lugar => ehArea(x) && typeof (x as Lugar).id === "string" && typeof (x as Lugar).nome === "string") : [];
}

/** O zoom e o centro para a área caber inteira na tela. */
export function enquadrar(a: Area, tela: { w: number; h: number }, zoom: { min: number; max: number }): { z: number; cx: number; cy: number } {
  const z = Math.min(tela.w / a.w, tela.h / a.h);
  return { z: Math.min(zoom.max, Math.max(zoom.min, z)), cx: a.x + a.w / 2, cy: a.y + a.h / 2 };
}

/** Quanto duas áreas são a mesma (0 a 1): o que têm em comum sobre o que cobrem juntas. */
export function semelhanca(a: Area, b: Area): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  const comum = w * h;
  return comum / (a.w * a.h + b.w * b.h - comum);
}

/** Onde a pessoa está: num lugar guardado, vendo o quadro inteiro, ou em nenhum dos dois. */
export function lugarAtual(vista: Area | null, lugares: Lugar[], tudo: Area | null): Lugar | "tudo" | null {
  if (!vista) return null;
  let melhor: Lugar | null = null, nota = 0.4;
  for (const l of lugares) { const s = semelhanca(vista, l); if (s > nota) { melhor = l; nota = s; } }
  const veTudo = !!tudo && tudo.x >= vista.x && tudo.y >= vista.y && tudo.x + tudo.w <= vista.x + vista.w && tudo.y + tudo.h <= vista.y + vista.h;
  // Vendo tudo, o nome guardado só vale se a tela estiver mesmo naquele lugar.
  if (veTudo && nota < 0.8) return "tudo";
  return melhor;
}

/** O nome que o Órbita sugere: o texto maior que está à vista, se for curto; senão "Lugar 2". */
export function nomeDoLugar(els: Elemento[], area: Area, quantos: number, m: MedidaTexto, liso: (html: string) => string): string {
  let nome = "", maior = 0;
  for (const e of els) {
    if (e.tipo !== "texto" || e.tamanho <= maior) continue;
    const l = limitesDoElemento(e, m);
    if (!l || l.x < area.x || l.y < area.y || l.x + l.largura > area.x + area.w || l.y + l.altura > area.y + area.h) continue;
    const s = liso(e.texto).replace(/\s+/g, " ").trim();
    if (s && s.length <= 32) { nome = s; maior = e.tamanho; }
  }
  return nome || `Lugar ${quantos + 1}`;
}
