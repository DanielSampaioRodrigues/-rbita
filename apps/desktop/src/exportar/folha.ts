// Uma folha A4 simples em PDF, a partir de um texto curto (o resumo da consulta, o cartão do
// pet). O texto usa quatro marcas do Markdown: "# ", "## ", "### ", "- " e **negrito**.
import { gerarPdf } from "./pdf";
import { medirPaginas } from "./medir";

const LARGURA = 794, ALTURA = 1123, MARGEM = 76;

export type Pedaco = { tag: "h1" | "h2" | "h3" | "p" | "li"; partes: { texto: string; forte: boolean }[] };

/** Lê o texto e separa em pedaços. */
export function pedacos(texto: string): Pedaco[] {
  return texto.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = /^(#{1,3}|-)\s+(.*)$/.exec(l);
    const tag = !m ? "p" : m[1] === "-" ? "li" : (`h${m[1].length}` as "h1" | "h2" | "h3");
    const partes = (m ? m[2] : l).split("**").map((p, i) => ({ texto: p, forte: i % 2 === 1 })).filter((p) => p.texto);
    return { tag, partes } as Pedaco;
  });
}

/** O mesmo texto sem as marcas, para colar em qualquer lugar. */
export const semMarcas = (texto: string) => texto.replace(/^#{1,3}\s+/gm, "").replaceAll("**", "").trim();

const ESTILO: Record<Pedaco["tag"], string> = {
  h1: 'font: 700 32px/1.15 "Alegreya Sans"; margin: 0 0 6px',
  h2: 'font: 700 20px/1.25 "Alegreya Sans"; margin: 26px 0 6px',
  h3: "font-weight: 700; margin: 12px 0 4px",
  p: "margin: 0 0 8px",
  li: "margin: 0 0 6px; padding-left: 18px; position: relative",
};

/** Recorta a foto num quadrado, pelo meio: o PDF não corta imagem sozinho. */
function quadrada(img: HTMLImageElement, lado = 640): string {
  const l = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement("canvas");
  c.width = c.height = Math.min(lado, l);
  c.getContext("2d")!.drawImage(img, (img.naturalWidth - l) / 2, (img.naturalHeight - l) / 2, l, l, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.9);
}

function montar(texto: string, foto?: string | null): { raiz: HTMLElement; pronto: Promise<unknown> } {
  const raiz = document.createElement("div");
  raiz.setAttribute("aria-hidden", "true");
  raiz.style.cssText = `position: fixed; left: -20000px; top: 0; width: ${LARGURA}px; padding: ${MARGEM}px; box-sizing: border-box; background: none; color: rgb(24, 31, 58); font: 400 16px/1.5 "Atkinson Hyperlegible Next Variable"`;
  let pronto: Promise<unknown> = Promise.resolve();
  if (foto) {
    const img = document.createElement("img");
    img.src = foto;
    img.style.cssText = "float: right; width: 170px; height: 170px; margin: 0 0 16px 24px";
    raiz.appendChild(img);
    pronto = img.decode().then(() => { img.src = quadrada(img); return img.decode(); }).catch(() => img.remove());
  }
  for (const p of pedacos(texto)) {
    const el = document.createElement("div");
    el.style.cssText = ESTILO[p.tag];
    if (p.tag === "li") {
      const ponto = document.createElement("span");
      ponto.style.cssText = "position: absolute; left: 2px; top: 0";
      ponto.textContent = "•";
      el.appendChild(ponto);
    }
    for (const x of p.partes) {
      const s = document.createElement("span");
      if (x.forte) s.style.fontWeight = "700";
      s.textContent = x.texto;
      el.appendChild(s);
    }
    raiz.appendChild(el);
  }
  document.body.appendChild(raiz);
  return { raiz, pronto };
}

/** Empurra para a folha seguinte o que cairia no corte. Devolve quantas folhas são. */
function repartir(raiz: HTMLElement): number {
  const filhos = [...raiz.children] as HTMLElement[];
  let folhas = 1;
  const topo = raiz.getBoundingClientRect().top;
  filhos.forEach((el, i) => {
    // Um título nunca fica sozinho no pé da folha.
    const titulo = el.style.font.startsWith("700") || el.style.fontWeight === "700";
    const ultimo = titulo && filhos[i + 1] ? filhos[i + 1] : el;
    const fim = ultimo.getBoundingClientRect().bottom - topo;
    if (fim <= folhas * ALTURA - MARGEM || el.tagName === "IMG") return;
    const inicio = el.getBoundingClientRect().top - topo;
    const calco = document.createElement("div");
    calco.style.height = `${folhas * ALTURA + MARGEM - inicio}px`;
    raiz.insertBefore(calco, el);
    el.style.marginTop = "0";
    folhas++;
  });
  return folhas;
}

/** O texto em PDF, com letra de verdade (dá para buscar e copiar). */
export async function folhaEmPdf(titulo: string, texto: string, foto?: string | null): Promise<Uint8Array> {
  const { raiz, pronto } = montar(texto, foto);
  try {
    await Promise.all([pronto, document.fonts?.load('700 32px "Alegreya Sans"'), document.fonts?.load('400 16px "Atkinson Hyperlegible Next Variable"'), document.fonts?.load('700 16px "Atkinson Hyperlegible Next Variable"')]);
    const folhas = repartir(raiz);
    const r = raiz.getBoundingClientRect();
    const regioes = Array.from({ length: folhas }, (_, i) => ({ x: r.left, y: r.top + i * ALTURA, largura: LARGURA, altura: ALTURA }));
    return (await gerarPdf(medirPaginas(raiz, regioes, 1, LARGURA, ALTURA), { titulo })).bytes;
  } finally {
    raiz.remove();
  }
}
