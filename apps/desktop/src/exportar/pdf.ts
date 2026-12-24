// Monta o PDF a partir das páginas medidas (medir.ts), com pdf-lib (MIT): texto de
// verdade (dá para buscar, copiar e o detector de plágio lê), traços e formas em
// vetor (nítidos em qualquer zoom) e imagens. Cada palavra vai no lugar exato em que
// estava na tela; se a fonte do PDF for um pouco mais larga ou estreita, a palavra é
// ajustada à largura medida.
import { textos } from "../textos/pt-BR";
import type { PDFDocument, PDFImage, PDFPage, PDFRef } from "pdf-lib";
import { FontesDoPdf, type FontePdf } from "./fontesPdf";
import { fundoComoImagem } from "./fundos";
import { caminhoRetangulo, compor, type Cor, type ItemDesenho, type Matriz, type PaginaMedida } from "./medir";

const PT = 0.75; // 1 px (96 por polegada) = 0,75 pt
const ITALICO_FALSO = Math.tan((12 * Math.PI) / 180);

export interface ResultadoPdf {
  bytes: Uint8Array;
  /** Fontes do aparelho que entraram no PDF por uma parecida. */
  aproximadas: string[];
}

/** Lê os bytes de uma imagem (data:, blob: ou do próprio app). */
async function bytesDaImagem(src: string): Promise<Uint8Array | null> {
  try {
    const r = await fetch(src);
    return new Uint8Array(await r.arrayBuffer());
  } catch {
    return null;
  }
}

/** Imagem em formato que não é PNG nem JPEG (WebP, GIF, SVG): passa pelo canvas. */
async function paraPng(src: string): Promise<Uint8Array | null> {
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch { return null; }
  const tela = document.createElement("canvas");
  tela.width = img.naturalWidth || 1; tela.height = img.naturalHeight || 1;
  tela.getContext("2d")?.drawImage(img, 0, 0);
  const url = tela.toDataURL("image/png");
  return bytesDaImagem(url);
}

const curto4 = (n: number) => String(Math.round(n * 1e4) / 1e4);
const curto = (n: number) => String(Math.round(n * 100) / 100);

/** O caminho do SVG (M, L, Q, C e Z, absolutos) em comandos do PDF, com duas casas depois da vírgula. Outros comandos: null.
 *  Um caderno tem milhares de traços: escrever direto deixa o arquivo bem menor e muito mais rápido de fazer. */
export function caminhoEmPdf(d: string): string | null {
  if (/[^MLQCZz\d\s,.eE+-]/.test(d)) return null;
  const saida: string[] = [];
  let x = 0, y = 0, x0 = 0, y0 = 0;
  // Retas seguidas que cabem numa reta só (todos os pontos do meio a menos de 0,04 px dela) viram uma.
  let deX = 0, deY = 0, meio: [number, number][] = [];
  const soltar = () => { if (meio.length) { const [a, b] = meio[meio.length - 1]; saida.push(`${curto(a)} ${curto(b)} l`); } meio = []; };
  const reta = (a: number, b: number) => {
    if (!meio.length) { deX = x; deY = y; }
    const vx = a - deX, vy = b - deY, m = Math.hypot(vx, vy);
    const cabe = m > 0 && meio.length < 24 && meio.every(([px, py]) => { const ao = ((px - deX) * vx + (py - deY) * vy) / m; return ao >= 0 && ao <= m && Math.abs((px - deX) * vy - (py - deY) * vx) / m < 0.04; });
    if (!cabe && meio.length) { soltar(); deX = x; deY = y; }
    meio.push([a, b]);
  };
  for (const [, c, args] of d.matchAll(/([MLQCZz])([^MLQCZz]*)/g)) {
    const n = (args.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? []).map(Number);
    if (c === "Z" || c === "z") { soltar(); saida.push("h"); x = x0; y = y0; continue; }
    const passo = c === "Q" ? 4 : c === "C" ? 6 : 2;
    if (!n.length || n.length % passo) return null;
    for (let i = 0; i < n.length; i += passo) {
      if (c === "M" && i === 0) { soltar(); x0 = n[0]; y0 = n[1]; saida.push(`${curto(n[0])} ${curto(n[1])} m`); }
      else if (c === "M" || c === "L") reta(n[i], n[i + 1]);
      else if (c === "C") soltar(), saida.push(`${n.slice(i, i + 6).map(curto).join(" ")} c`);
      else {
        // A curva de um ponto só vira a de dois pontos, que é a que o PDF conhece.
        const [qx, qy, fx, fy] = n.slice(i, i + 4);
        // Quase reta (menos de 0,05 px de barriga): vai como reta. É o caso da maioria dos pedaços de um traço à mão.
        if (Math.hypot(x - 2 * qx + fx, y - 2 * qy + fy) < 0.2) reta(fx, fy);
        else soltar(), saida.push(`${[x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), fx + (2 / 3) * (qx - fx), fy + (2 / 3) * (qy - fy), fx, fy].map(curto).join(" ")} c`);
      }
      x = n[i + passo - 2]; y = n[i + passo - 1];
    }
  }
  soltar();
  return saida.length ? saida.join("\n") : null;
}

/** Aperta o conteúdo da página com o compactador do próprio navegador, que é bem mais rápido que o da biblioteca e não
 *  para a tela. Sem ele, a biblioteca aperta tudo no fim, como sempre fez. */
async function apertar(doc: PDFDocument, page: PDFPage, PDFRawStream: typeof import("pdf-lib").PDFRawStream) {
  if (typeof CompressionStream === "undefined") return;
  const dentro = page as unknown as { contentStream?: { getUnencodedContents(): Uint8Array }; contentStreamRef?: PDFRef };
  if (!dentro.contentStream || !dentro.contentStreamRef) return;
  const cru = dentro.contentStream.getUnencodedContents();
  const tubo = new CompressionStream("deflate"), entra = tubo.writable.getWriter();
  const saiu = new Response(tubo.readable).arrayBuffer();
  await entra.write(cru as BufferSource);
  await entra.close();
  const apertado = new Uint8Array(await saiu);
  doc.context.assign(dentro.contentStreamRef, PDFRawStream.of(doc.context.obj({ Filter: "FlateDecode", Length: apertado.length }), apertado));
  dentro.contentStream = undefined;
  dentro.contentStreamRef = undefined;
}

/** `paginas` pode chegar aos poucos (caderno grande); `aoAndar` conta as que já foram. */
export async function gerarPdf(paginas: PaginaMedida[] | AsyncIterable<PaginaMedida>, meta: { titulo: string; autor?: string }, aoAndar?: (feitas: number) => void): Promise<ResultadoPdf> {
  const lib = await import("pdf-lib");
  const { default: fontkit } = await import("@pdf-lib/fontkit");
  const { PDFDocument, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix, setTextRenderingMode, TextRenderingMode, setLineWidth, setStrokingRgbColor, LineCapStyle, setCharacterSpacing, PDFOperator, setGraphicsState, PDFRawStream } = lib;
  const doc: PDFDocument = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(meta.titulo || "Documento");
  if (meta.autor) doc.setAuthor(meta.autor);
  doc.setCreator("Órbita");
  doc.setProducer("Órbita (pdf-lib)");
  doc.setLanguage("pt-BR");
  const fontes = new FontesDoPdf(doc);
  const imagens = new Map<string, Promise<PDFImage | null>>();
  const imagem = (src: string) => {
    let p = imagens.get(src);
    if (!p) {
      p = (async () => {
        let b = await bytesDaImagem(src);
        if (!b) return null;
        const png = b[0] === 0x89 && b[1] === 0x50;
        const jpg = b[0] === 0xff && b[1] === 0xd8;
        if (!png && !jpg) { b = await paraPng(src); if (!b) return null; }
        try { return jpg ? await doc.embedJpg(b) : await doc.embedPng(b); } catch { return null; }
      })();
      imagens.set(src, p);
    }
    return p;
  };
  const cor = (c: Cor) => rgb(Math.min(1, Math.max(0, c.r)), Math.min(1, Math.max(0, c.g)), Math.min(1, Math.max(0, c.b)));
  const F: Matriz = [1, 0, 0, -1, 0, 0];

  let feitas = 0;
  for await (const pag of paginas) {
    const H = pag.altura * PT;
    const page: PDFPage = doc.addPage([pag.largura * PT, H]);
    const P: Matriz = [PT, 0, 0, -PT, 0, H];
    const comMatriz = (K: Matriz, desenhar: () => void) => {
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...K));
      desenhar();
      page.pushOperators(popGraphicsState());
    };

    // Transparência: uma ficha por valor, e não uma por traço.
    const fichas = new Map<string, ReturnType<typeof page.node.newExtGState>>();
    const transparencia = (dentro: number, borda: number) => {
      const chave = `${dentro}|${borda}`;
      let k = fichas.get(chave);
      if (!k) { k = page.node.newExtGState("GS", doc.context.obj({ Type: "ExtGState", ca: dentro, CA: borda })); fichas.set(chave, k); }
      return setGraphicsState(k);
    };
    const tinta = (c: Cor) => { const k = cor(c); return `${curto4(k.red)} ${curto4(k.green)} ${curto4(k.blue)}`; };
    const caminho = (it: Extract<ItemDesenho, { tipo: "caminho" }>): boolean => {
      const d = caminhoEmPdf(it.d);
      if (!d || (!it.preencher && !it.contorno)) return false;
      const ponta = it.ponta === "round" ? 1 : it.ponta === "square" ? 2 : 0;
      const antes = [it.preencher && `${tinta(it.preencher)} rg`, it.contorno && `${tinta(it.contorno)} RG ${curto4(it.larguraContorno ?? 1)} w ${ponta} J`].filter(Boolean).join("\n");
      const fim = (it.preencher && it.contorno ? (it.parImpar ? "B*" : "B") : it.preencher ? (it.parImpar ? "f*" : "f") : "S") as Parameters<typeof PDFOperator.of>[0];
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...compor(P, it.matriz)), transparencia(it.preencher?.a ?? 1, it.contorno?.a ?? 1), PDFOperator.of(fim, [`${antes}\n${d}\n`]), popGraphicsState());
      return true;
    };

    const texto = async (it: Extract<ItemDesenho, { tipo: "texto" }>) => {
      const f = await fontes.fonte(it.familia, it.peso, it.italico);
      // Um PDF sem o texto, e sem aviso, seria pior do que não sair.
      if (!f) throw new Error(textos.caderno.enviar.semLetras);
      // Letras que a fonte não tem caem numa reserva (ou somem, se nem ela tiver).
      let reserva: FontePdf | null = null;
      const pedacos: { t: string; f: FontePdf; pequeno: boolean }[] = [];
      for (const ch of Array.from(it.texto)) {
        const cp = ch.codePointAt(0) ?? 32;
        let fonte = f;
        if (!f.letras.has(cp)) {
          reserva ??= await fontes.fonte("Arimo", it.peso, it.italico);
          if (!reserva || !reserva.letras.has(cp)) continue;
          fonte = reserva;
        }
        // Versalete: as minúsculas viram maiúsculas menores.
        const pequeno = !!it.versalete && ch !== ch.toLocaleUpperCase("pt-BR");
        const t = pequeno ? ch.toLocaleUpperCase("pt-BR") : ch;
        const ult = pedacos[pedacos.length - 1];
        if (ult && ult.f === fonte && ult.pequeno === pequeno) ult.t += t; else pedacos.push({ t, f: fonte, pequeno });
      }
      if (!pedacos.length) return;
      const tam = it.tamanho * PT;
      const larguras = pedacos.map((p) => p.f.fonte.widthOfTextAtSize(p.t, p.pequeno ? tam * 0.78 : tam));
      // Espaço entre letras: entra em cada letra (operador Tc), sem esticar a letra.
      const ls = (it.espacamento ?? 0) * PT;
      const letras = pedacos.map((p) => Array.from(p.t).length);
      const natural = larguras.reduce((a, b) => a + b, 0) + ls * letras.reduce((a, b) => a + b, 0);
      if (natural <= 0) return;
      const X = it.x * PT, Y = H - it.y * PT;
      const sx = Math.min(1.6, Math.max(0.6, (it.largura * PT) / natural));
      const inclinar = f.italicoFalso ? ITALICO_FALSO : 0;
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(sx, 0, inclinar, 1, X - sx * X - inclinar * Y, 0));
      if (f.negritoFalso) page.pushOperators(setTextRenderingMode(TextRenderingMode.FillAndOutline), setLineWidth(tam * 0.035), setStrokingRgbColor(it.cor.r, it.cor.g, it.cor.b));
      if (ls) page.pushOperators(setCharacterSpacing(ls));
      let x = X;
      pedacos.forEach((p, i) => {
        page.drawText(p.t, { x, y: Y, size: p.pequeno ? tam * 0.78 : tam, font: p.f.fonte, color: cor(it.cor), opacity: it.cor.a });
        x += larguras[i] + ls * letras[i];
      });
      page.pushOperators(popGraphicsState());
    };

    for (const it of pag.itens) {
      try {
        if (it.tipo === "texto") await texto(it);
        else if (it.tipo === "retangulo") {
          const d = caminhoRetangulo(it.x, it.y, it.w, it.h, it.raio);
          page.drawSvgPath(d, { x: 0, y: H, scale: PT, color: cor(it.cor), opacity: it.cor.a, borderWidth: 0 });
        } else if (it.tipo === "linha") {
          page.drawLine({ start: { x: it.x1 * PT, y: H - it.y1 * PT }, end: { x: it.x2 * PT, y: H - it.y2 * PT }, thickness: it.largura * PT, color: cor(it.cor), opacity: it.cor.a, lineCap: it.ponta === "round" ? LineCapStyle.Round : LineCapStyle.Butt, ...(it.tracejado ? { dashArray: it.tracejado.map((v) => v * PT), dashPhase: 0 } : {}) });
        } else if (it.tipo === "caminho") {
          if (caminho(it)) continue;
          const K = compor(compor(P, it.matriz), F);
          comMatriz(K, () => page.drawSvgPath(it.d, {
            x: 0, y: 0, scale: 1,
            color: it.preencher ? cor(it.preencher) : undefined, opacity: it.preencher?.a,
            borderColor: it.contorno ? cor(it.contorno) : undefined, borderOpacity: it.contorno?.a,
            borderWidth: it.contorno ? it.larguraContorno ?? 1 : 0,
            borderLineCap: it.ponta === "round" ? LineCapStyle.Round : it.ponta === "square" ? LineCapStyle.Projecting : LineCapStyle.Butt,
          }));
        } else if (it.tipo === "imagem" || it.tipo === "fundo") {
          let src: string | null; let M: Matriz; let op: number;
          if (it.tipo === "fundo") {
            src = await fundoComoImagem(it);
            M = [it.w, 0, 0, it.h, it.x, it.y]; op = it.opacidade;
          } else { src = it.src; M = it.matriz; op = it.opacidade; }
          if (!src) continue;
          const img = await imagem(src);
          if (!img) continue;
          const K = compor(compor(P, M), [1, 0, 0, -1, 0, 1]);
          comMatriz(K, () => page.drawImage(img, { x: 0, y: 0, width: 1, height: 1, opacity: op }));
        } else if (it.tipo === "caixinha") {
          const x = it.x * PT, y = H - (it.y + it.lado) * PT, l = it.lado * PT;
          page.drawRectangle({ x, y, width: l, height: l, borderColor: cor(it.cor), borderWidth: Math.max(0.6, l / 12), opacity: 0 , borderOpacity: it.cor.a });
          if (it.marcada) {
            const d = `M${it.x + it.lado * 0.2} ${it.y + it.lado * 0.52}L${it.x + it.lado * 0.42} ${it.y + it.lado * 0.75}L${it.x + it.lado * 0.82} ${it.y + it.lado * 0.27}`;
            page.drawSvgPath(d, { x: 0, y: H, scale: PT, borderColor: cor(it.cor), borderWidth: Math.max(1, it.lado / 8), borderLineCap: LineCapStyle.Round });
          }
        }
      } catch {
        // Um item que não deu certo não impede o resto da página.
      }
    }
    await apertar(doc, page, PDFRawStream);
    aoAndar?.(++feitas);
    // Uma folga entre as páginas, para a tela não parar.
    await new Promise((ok) => setTimeout(ok));
  }
  const bytes = await doc.save();
  return { bytes, aproximadas: [...fontes.aproximadas] };
}
