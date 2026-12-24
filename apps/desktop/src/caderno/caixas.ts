// Caixas ligadas do quadro infinito: escrever dentro de uma forma, criar a próxima caixa já
// ligada por uma seta e ligar duas que existem. Uma "caixa" é uma forma fechada (com ou sem
// texto dentro, os dois no mesmo grupo) ou um texto solto. Tudo puro (sem React, sem DOM).
import { type Elemento, type Forma, type Texto } from "@orbita/caderno";
import { FECHADAS, limitesDoElemento, type MedidaTexto } from "./edicao";

export type LadoCaixa = "cima" | "direita" | "baixo" | "esquerda";
export const LADOS_CAIXA: LadoCaixa[] = ["cima", "direita", "baixo", "esquerda"];
const VETOR: Record<LadoCaixa, [number, number]> = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] };
/** O vão entre uma caixa e a próxima (onde a seta aparece). */
const VAO = { x: 110, y: 90 };

export interface Caixa { base: Forma | Texto; texto?: Texto; ids: string[] }
/** Um retângulo pelos cantos. */
export interface Cantos { x0: number; y0: number; x1: number; y1: number }

const ehFechada = (e: Elemento): e is Forma => e.tipo === "forma" && FECHADAS.has(e.forma);
const ehLinha = (e: Elemento) => e.tipo === "forma" && !FECHADAS.has(e.forma);

/** A seleção é uma caixa só? (um texto, uma forma fechada, ou a forma com o texto dela). */
export function caixaDe(els: Elemento[], ids: string[]): Caixa | null {
  const sel = els.filter((e) => ids.includes(e.id));
  if (sel.length === 1) {
    const e = sel[0];
    if (e.tipo === "texto") return { base: e, texto: e, ids: [e.id] };
    return ehFechada(e) ? { base: e, ids: [e.id] } : null;
  }
  const formas = sel.filter(ehFechada), textos = sel.filter((e): e is Texto => e.tipo === "texto");
  const g = sel[0]?.grupo;
  if (!g || sel.some((e) => e.grupo !== g) || formas.length !== 1 || textos.length !== 1 || sel.length !== 2) return null;
  return { base: formas[0], texto: textos[0], ids: sel.map((e) => e.id) };
}

/** Quanto da largura da forma serve para texto (o resto cairia fora do contorno). */
const UTIL: Record<string, number> = { retangulo: 0.9, elipse: 0.7, losango: 0.56, triangulo: 0.5, estrela: 0.42 };

/** Uma caixa de texto vazia no meio da forma. */
export function textoNaForma(f: Forma, tamanho: number, id: string, grupo: string): Texto {
  const w = Math.abs(f.x2 - f.x1), cx = (f.x1 + f.x2) / 2, cy = (f.y1 + f.y2) / 2;
  const largura = Math.max(60, Math.round(w * (UTIL[f.forma] ?? 0.9)));
  return { tipo: "texto", id, x: cx - largura / 2, y: cy - tamanho * 0.75, largura, texto: "", cor: f.cor, tamanho, alinhamento: "centro", grupo };
}

/** Escrever numa forma: o texto que já está nela (junta os dois) ou um novo, no meio. */
export function escreverNaForma(els: Elemento[], formaId: string, tamanho: number, m: MedidaTexto, novoId: () => string): { elementos: Elemento[]; texto: string; ids: string[] } | null {
  const f = els.find((e) => e.id === formaId);
  if (!f || !ehFechada(f)) return null;
  const doGrupo = f.grupo ? els.filter((e): e is Texto => e.tipo === "texto" && e.grupo === f.grupo) : [];
  if (doGrupo.length) return { elementos: els, texto: doGrupo[0].id, ids: els.filter((e) => e.grupo === f.grupo).map((e) => e.id) };
  const lf = limitesDoElemento(f, m);
  const dentro = lf && els.find((e): e is Texto => {
    if (e.tipo !== "texto" || e.grupo) return false;
    const l = limitesDoElemento(e, m);
    return !!l && l.x >= lf.x - 4 && l.y >= lf.y - 4 && l.x + l.largura <= lf.x + lf.largura + 4 && l.y + l.altura <= lf.y + lf.altura + 4;
  });
  const grupo = f.grupo ?? novoId();
  if (dentro) return { elementos: els.map((e) => (e.id === f.id || e.id === dentro.id ? { ...e, grupo } : e)), texto: dentro.id, ids: [f.id, dentro.id] };
  const t = textoNaForma(f, tamanho, novoId(), grupo);
  const i = els.indexOf(f);
  return { elementos: [...els.slice(0, i), { ...f, grupo }, t, ...els.slice(i + 1)], texto: t.id, ids: [f.id, t.id] };
}

/** Depois de escrever: o texto volta para o meio da forma, e a forma cresce se ele não coube. */
export function centrarNaForma(els: Elemento[], textoId: string, m: MedidaTexto): Elemento[] {
  const t = els.find((e) => e.id === textoId);
  if (!t || t.tipo !== "texto" || !t.grupo) return els;
  const doGrupo = els.filter((e) => e.grupo === t.grupo);
  const f = doGrupo.find(ehFechada);
  if (!f || doGrupo.length !== 2) return els;
  const alt = m.altura(t), y0 = Math.min(f.y1, f.y2), y1 = Math.max(f.y1, f.y2), cy = (y0 + y1) / 2, cx = (f.x1 + f.x2) / 2;
  const falta = Math.max(0, alt + 16 - (y1 - y0) * (f.forma === "retangulo" ? 1 : UTIL[f.forma] ?? 1));
  const y = cy - alt / 2, x = cx - t.largura / 2;
  if (!falta && Math.abs(t.y - y) < 0.5 && Math.abs(t.x - x) < 0.5) return els;
  const cima = f.y1 <= f.y2;
  return els.map((e) => (e.id === t.id ? { ...t, x, y } : e.id === f.id && falta ? { ...f, y1: f.y1 + (cima ? -falta : falta) / 2, y2: f.y2 + (cima ? falta : -falta) / 2 } : e));
}

/** O lugar está livre? (setas e retas não contam: passam por baixo). */
function livre(els: Elemento[], c: Cantos, m: MedidaTexto): boolean {
  return els.every((e) => {
    if (ehLinha(e)) return true;
    const l = limitesDoElemento(e, m);
    return !l || l.x > c.x1 + 12 || l.x + l.largura < c.x0 - 12 || l.y > c.y1 + 12 || l.y + l.altura < c.y0 - 12;
  });
}

export interface NovaCaixa {
  elementos: Elemento[];
  /** O texto a abrir para escrever. */
  texto: string;
  /** A caixa nova (para selecionar depois) e a seta que a liga. */
  ids: string[]; seta: string;
  /** Onde a caixa nova fica: o texto solto se ajusta a este lugar quando a pessoa acaba de escrever. */
  lugar: Cantos;
}

/** A próxima caixa, igual à selecionada, para o lado pedido (ou no ponto em que a pessoa soltou). */
export function novaCaixa(els: Elemento[], ids: string[], lado: LadoCaixa, m: MedidaTexto, tamanho: number, novoId: () => string, ponto?: { x: number; y: number }): NovaCaixa | null {
  const c = caixaDe(els, ids);
  const l = c && limitesDoElemento(c.base, m);
  if (!c || !l) return null;
  // Forma que cresceu por causa do texto: a próxima volta à altura de uma linha.
  const linha = (c.texto?.tamanho ?? tamanho) * 1.3 + 56;
  const cheia = c.base.tipo === "forma" && c.base.forma === "retangulo" && !!c.texto && l.altura > linha && l.altura - m.altura(c.texto) < 24;
  const { base } = c, w = l.largura, h = cheia ? linha : l.altura, [vx, vy] = VETOR[lado];
  let cx = ponto?.x ?? l.x + w / 2 + vx * (w + VAO.x), cy = ponto?.y ?? l.y + l.altura / 2 + vy * ((l.altura + h) / 2 + VAO.y);
  const cantos = (x: number, y: number): Cantos => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });
  // Já tem algo ali? Procura para os dois lados, o mais perto primeiro.
  if (!ponto) for (let i = 0; i < 40; i++) {
    const n = i % 2 ? (i + 1) / 2 : -i / 2, x = cx + (vy ? n * (w + 40) : 0), y = cy + (vx ? n * (h + 40) : 0);
    if (livre(els, cantos(x, y), m)) { cx = x; cy = y; break; }
  }
  const novos: (Forma | Texto)[] = [];
  let texto: Texto;
  if (base.tipo === "forma") {
    const { ligaInicio: _i, ligaFim: _f, ...limpa } = base;
    const grupo = novoId(), dx = cx - (base.x1 + base.x2) / 2, k = cheia ? h / l.altura : 1;
    const y = (v: number) => cy + (v - (base.y1 + base.y2) / 2) * k;
    const f: Forma = { ...limpa, id: novoId(), grupo, x1: base.x1 + dx, x2: base.x2 + dx, y1: y(base.y1), y2: y(base.y2) };
    texto = textoNaForma(f, c.texto?.tamanho ?? tamanho, novoId(), grupo);
    if (c.texto) texto = { ...texto, cor: c.texto.cor, ...(c.texto.fonte ? { fonte: c.texto.fonte } : {}) };
    novos.push(f, texto);
  } else {
    const { grupo: _g, ...limpo } = base;
    texto = { ...limpo, id: novoId(), texto: "", x: cx - w / 2, y: cy - h / 2 };
    novos.push(texto);
  }
  const seta: Forma = { tipo: "forma", id: novoId(), forma: "seta", x1: l.x + w / 2, y1: l.y + l.altura / 2, x2: cx, y2: cy, cor: base.cor, espessura: base.tipo === "forma" ? base.espessura : 3, ligaInicio: base.id, ligaFim: novos[0].id };
  return { elementos: [...els, ...novos, seta], texto: texto.id, ids: novos.map((e) => e.id), seta: seta.id, lugar: cantos(cx, cy) };
}

/** O texto solto que acabou de ser escrito encosta no lugar reservado: o lado virado para a
 *  caixa de origem fica parado e o meio continua alinhado com ela. */
export function assentarTexto(els: Elemento[], textoId: string, lado: LadoCaixa, c: Cantos, m: MedidaTexto): Elemento[] {
  return els.map((e) => {
    if (e.id !== textoId || e.tipo !== "texto" || e.grupo) return e;
    const l = limitesDoElemento(e, m);
    if (!l) return e;
    const x = lado === "direita" ? c.x0 : lado === "esquerda" ? c.x1 - l.largura : (c.x0 + c.x1 - l.largura) / 2;
    const y = lado === "baixo" ? c.y0 : lado === "cima" ? c.y1 - l.altura : (c.y0 + c.y1 - l.altura) / 2;
    return { ...e, x: Math.round(e.x + x - l.x), y: Math.round(e.y + y - l.y) };
  });
}

/** Uma seta entre duas coisas do quadro. Tocar no texto de uma caixa liga a caixa. Repetida, não entra. */
export function ligarCaixas(els: Elemento[], deId: string, paraId: string, novoId: () => string): Elemento[] {
  const inteira = (id: string) => { const e = els.find((x) => x.id === id); return e?.tipo === "texto" && e.grupo ? els.find((x) => x.grupo === e.grupo && ehFechada(x)) ?? e : e; };
  const a = inteira(deId), b = inteira(paraId);
  if (!a || !b || a.id === b.id || els.some((e) => e.tipo === "forma" && ((e.ligaInicio === a.id && e.ligaFim === b.id) || (e.ligaInicio === b.id && e.ligaFim === a.id)))) return els;
  const cor = a.tipo === "imagem" ? "#1f2937" : a.cor;
  return [...els, { tipo: "forma", id: novoId(), forma: "seta", x1: 0, y1: 0, x2: 0, y2: 0, cor, espessura: a.tipo === "forma" ? a.espessura : 3, ligaInicio: a.id, ligaFim: b.id }];
}
