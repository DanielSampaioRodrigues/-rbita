// Foto da lousa (ou do livro, ou da folha) que vira texto ou quadro. Aqui fica a parte que
// só faz conta: limpar o que a IA leu, marcar as dúvidas e montar as caixas do quadro.
import type { Elemento, Forma, Texto } from "@orbita/caderno";
import DOMPurify from "dompurify";
import type { ItemDaFoto, QuadroDaFoto } from "../api";
import { textoNaForma } from "./caixas";

/** Uma foto já guardada no cofre, com o tamanho dela em pixels. */
export interface FotoGuardada { anexoId: string; largura: number; altura: number }
/** [x, y, largura, altura] de 0 a 1000 da foto. */
export type CaixaFoto = [number, number, number, number];

export function lerCaixa(v: unknown): CaixaFoto | null {
  const n = (typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : Array.isArray(v) ? v : []).map(Number);
  if (n.length !== 4 || n.some((x) => !Number.isFinite(x)) || n[2] <= 0 || n[3] <= 0) return null;
  const x = Math.min(990, Math.max(0, n[0])), y = Math.min(990, Math.max(0, n[1]));
  return [x, y, Math.min(1000 - x, n[2]), Math.min(1000 - y, n[3])];
}

/** O pedaço da foto a mostrar em volta da palavra: com folga, porque a IA erra um pouco o lugar.
 *  Sem lugar, a foto inteira. */
export function recorte(caixa: CaixaFoto | null, largura: number, altura: number): { x: number; y: number; w: number; h: number } {
  if (!caixa) return { x: 0, y: 0, w: largura, h: altura };
  const [cx, cy, cl, ca] = caixa, w = Math.min(largura, Math.max(cl * 2, 260) * (largura / 1000)), h = Math.min(altura, Math.max(ca * 2.6 * (altura / 1000), 0.42 * w));
  const x = ((cx + cl / 2) / 1000) * largura - w / 2, y = ((cy + ca / 2) / 1000) * altura - h / 2;
  return { x: Math.round(Math.max(0, Math.min(x, largura - w))), y: Math.round(Math.max(0, Math.min(y, altura - h))), w: Math.round(w), h: Math.round(h) };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAtributo = (s: string) => esc(s).replace(/"/g, "&quot;");
const marca = (palavra: string, foto: string, caixa: CaixaFoto | null) => `<mark class="duvida-foto" data-duvida="" data-foto="${escAtributo(foto)}" data-caixa="${caixa ? caixa.map(Math.round).join(" ") : ""}">${esc(palavra)}</mark>`;

/** O texto lido, limpo, com cada dúvida ligada à foto guardada. */
export function textoDaFoto(html: string, fotos: FotoGuardada[]): { html: string; titulo: string; duvidas: number } {
  const limpo = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["h1", "h2", "h3", "p", "ul", "ol", "li", "strong", "em", "b", "i", "u", "s", "blockquote", "table", "thead", "tbody", "tr", "th", "td", "hr", "br", "mark"],
    ALLOWED_ATTR: ["data-foto", "data-caixa"],
  });
  const corpo = new DOMParser().parseFromString(limpo, "text/html").body;
  let duvidas = 0;
  for (const m of [...corpo.querySelectorAll("mark")]) {
    const palavra = (m.textContent ?? "").trim();
    // Marcou uma frase inteira, ou nada: não é uma palavra em dúvida.
    if (!palavra || palavra.split(/\s+/).length > 4) { m.replaceWith(...m.childNodes); continue; }
    const foto = fotos[(Number(m.getAttribute("data-foto")) || 1) - 1] ?? fotos[0];
    m.outerHTML = marca(palavra, foto?.anexoId ?? "", lerCaixa(m.getAttribute("data-caixa")));
    duvidas++;
  }
  const titulo = (corpo.querySelector("h1, h2")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  // Texto solto, sem parágrafo, viraria uma linha só no editor.
  return { html: corpo.children.length ? corpo.innerHTML : `<p>${corpo.innerHTML}</p>`, titulo, duvidas };
}

/** Resolve a dúvida de número `i` de um HTML: fica a palavra (corrigida ou não), sem o amarelo. */
export function resolverDuvida(html: string, i: number, palavra: string | null): string {
  const corpo = new DOMParser().parseFromString(html, "text/html").body;
  const m = corpo.querySelectorAll("mark[data-duvida]")[i];
  if (!m) return html;
  if (palavra === null) m.replaceWith(...m.childNodes); else m.replaceWith(palavra);
  corpo.normalize();
  return corpo.innerHTML;
}

// ---------- Quadro ----------

/** As cores do quadro: as da lousa, em tons que se leem bem no papel claro. */
const CORES: Record<string, string> = { preto: "#1f2937", azul: "#2f5590", vermelho: "#a8432f", verde: "#2f6b47", laranja: "#a85a14", roxo: "#6b4a8c" };
const LARGURA_FOTO = 1400;
interface Bloco { x: number; y: number; w: number; h: number }

/** Afasta o que ficou por cima do outro, cada um um pouco, pelo lado mais curto. */
export function separar(blocos: Bloco[], vao: number): Bloco[] {
  const b = blocos.map((x) => ({ ...x }));
  for (let volta = 0; volta < 80; volta++) {
    let mexeu = false;
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const p = b[i], q = b[j];
      const dx = (p.w + q.w) / 2 + vao - Math.abs(p.x + p.w / 2 - q.x - q.w / 2), dy = (p.h + q.h) / 2 + vao - Math.abs(p.y + p.h / 2 - q.y - q.h / 2);
      if (dx <= 0.5 || dy <= 0.5) continue;
      mexeu = true;
      if (dy <= dx) { const s = p.y + p.h / 2 <= q.y + q.h / 2 ? 1 : -1; p.y -= (s * dy) / 2; q.y += (s * dy) / 2; }
      else { const s = p.x + p.w / 2 <= q.x + q.w / 2 ? 1 : -1; p.x -= (s * dx) / 2; q.x += (s * dx) / 2; }
    }
    if (!mexeu) break;
  }
  return b;
}

const mediana = (n: number[]) => { const o = [...n].sort((a, b) => a - b); return o.length ? o[Math.floor(o.length / 2)] : 0; };

/** As caixas, os textos soltos e as setas do quadro, no lugar em que estavam na foto. `medir` dá a
 *  largura de uma linha na letra do quadro; as setas ficam presas às caixas (o caderno as acerta). */
export function quadroDaFoto(q: QuadroDaFoto, fotos: FotoGuardada[], medir: (linha: string, tamanho: number) => number, novoId: () => string, canto = { x: 900, y: 900 }): { elementos: Elemento[]; ids: string[]; duvidas: number } {
  const xDaFoto: number[] = [];
  fotos.reduce((x, _f, i) => { xDaFoto[i] = x; return x + LARGURA_FOTO + 120; }, 0);
  type Item = { dado: ItemDaFoto; linhas: string[]; foto: number; contorno: Forma["forma"] | null; titulo: boolean; caixa: CaixaFoto; ky: number };
  const itens: Item[] = q.itens.flatMap((dado): Item[] => {
    const caixa = lerCaixa(dado.caixa), linhas = String(dado.texto ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (!caixa || !linhas.length) return [];
    const foto = Math.min(fotos.length - 1, Math.max(0, (Number(dado.foto) || 1) - 1)), f = fotos[foto];
    return [{ dado, linhas, foto, caixa, titulo: dado.tipo === "titulo", contorno: dado.tipo === "caixa" ? "retangulo" : dado.tipo === "circulo" ? "elipse" : null, ky: f ? (LARGURA_FOTO * (f.altura / f.largura)) / 1000 : 1 }];
  });
  // Uma letra só para tudo (menos o título): na lousa o tamanho varia sem querer dizer nada.
  const letra = Math.round(Math.min(30, Math.max(20, mediana(itens.filter((i) => !i.titulo).map((i) => (i.caixa[3] * i.ky) / i.linhas.length / (i.contorno ? 2.4 : 1.5))))));
  const kx = LARGURA_FOTO / 1000;
  const medidos = itens.map((i) => {
    const tamanho = i.titulo ? Math.round(letra * 1.7) : letra, maior = Math.max(...i.linhas.map((l) => medir(l, tamanho)));
    const larguraTexto = Math.min(i.contorno ? 420 : 640, Math.ceil(maior * 1.03) + Math.round(tamanho * 0.8));
    const linhas = i.linhas.reduce((n, l) => n + Math.max(1, Math.ceil(medir(l, tamanho) / (larguraTexto - 8))), 0), alturaTexto = linhas * tamanho * 1.32;
    const util = i.contorno === "elipse" ? 0.7 : 0.9;
    const w = i.contorno ? Math.max(i.caixa[2] * kx, larguraTexto / util + 12) : larguraTexto, h = i.contorno ? Math.max(Math.min(i.caixa[3] * i.ky, 260), alturaTexto / (util === 0.7 ? 0.7 : 1) + 28) : alturaTexto;
    const cx = (i.caixa[0] + i.caixa[2] / 2) * kx + (xDaFoto[i.foto] ?? 0), cy = (i.caixa[1] + i.caixa[3] / 2) * i.ky;
    // Texto solto começa onde começava na lousa; caixa fica no mesmo meio.
    return { i, tamanho, alturaTexto, bloco: { x: i.contorno ? cx - w / 2 : i.caixa[0] * kx + (xDaFoto[i.foto] ?? 0), y: cy - h / 2, w, h } };
  });
  const lugares = separar(medidos.map((m) => m.bloco), 22);
  const x0 = Math.min(...lugares.map((l) => l.x)), y0 = Math.min(...lugares.map((l) => l.y));
  const elementos: Elemento[] = [], ids: string[] = [], base = new Map<number, string>();
  let duvidas = 0;
  medidos.forEach(({ i, tamanho, alturaTexto }, n) => {
    const l = { ...lugares[n], x: Math.round(lugares[n].x - x0 + canto.x), y: Math.round(lugares[n].y - y0 + canto.y) }, cor = CORES[String(i.dado.cor ?? "").toLowerCase()] ?? CORES.preto;
    const foto = fotos[i.foto]?.anexoId ?? "";
    let html = i.linhas.map((x) => `<p>${i.titulo ? `<strong>${esc(x)}</strong>` : esc(x)}</p>`).join("");
    for (const d of i.dado.duvidas ?? []) {
      const palavra = esc(String(d.palavra ?? "").trim());
      const onde = palavra ? html.indexOf(palavra) : -1;
      if (onde < 0) continue;
      html = html.slice(0, onde) + marca(String(d.palavra).trim(), foto, lerCaixa(d.caixa) ?? i.caixa) + html.slice(onde + palavra.length);
      duvidas++;
    }
    if (i.contorno) {
      const grupo = novoId();
      const f: Forma = { tipo: "forma", id: novoId(), forma: i.contorno, x1: l.x, y1: l.y, x2: l.x + l.w, y2: l.y + l.h, cor, espessura: 3, grupo };
      const t: Texto = { ...textoNaForma(f, tamanho, novoId(), grupo), texto: html, y: l.y + l.h / 2 - alturaTexto / 2 };
      elementos.push(f, t); ids.push(f.id, t.id); base.set(i.dado.id, f.id);
    } else {
      const t: Texto = { tipo: "texto", id: novoId(), x: l.x, y: l.y, largura: Math.ceil(l.w), texto: html, cor, tamanho };
      elementos.push(t); ids.push(t.id); base.set(i.dado.id, t.id);
    }
  });
  const ja = new Set<string>();
  for (const { de, para } of q.ligacoes ?? []) {
    const a = base.get(de), b = base.get(para);
    if (!a || !b || a === b || ja.has(`${a}>${b}`)) continue;
    ja.add(`${a}>${b}`);
    const s: Forma = { tipo: "forma", id: novoId(), forma: "seta", x1: 0, y1: 0, x2: 0, y2: 0, cor: CORES.preto, espessura: 3, ligaInicio: a, ligaFim: b };
    elementos.push(s); ids.push(s.id);
  }
  return { elementos, ids, duvidas };
}
