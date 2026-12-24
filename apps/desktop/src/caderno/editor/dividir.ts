// Onde o texto muda de página (conta pura, testável). Recebe os blocos do documento
// como ficariam numa folha sem fim e devolve onde cortar, com as regras de um bom
// texto impresso: título não fica sozinho no pé da página, parágrafo cortado leva
// pelo menos duas linhas para cada lado, tabela corta entre as linhas dela.

export interface LinhaMedida { topo: number; base: number; pos: number }
export interface BlocoMedido {
  /** Posição no documento, antes do bloco. */
  pos: number;
  topo: number;
  base: number;
  /** "texto" pode ser cortado entre linhas; "titulo" acompanha o bloco seguinte;
   *  "fileira" é uma linha de tabela; "folha" ocupa a página toda (capa). */
  tipo: "texto" | "titulo" | "fileira" | "inteiro" | "folha";
  /** Começa numa página nova. */
  antes?: boolean;
  /** As linhas do parágrafo (só é pedido quando ele não cabe). */
  linhas?: () => LinhaMedida[];
}
export interface Quebra {
  pos: number;
  /** Antes de um bloco, no meio de um parágrafo ou entre linhas de tabela. */
  onde: "bloco" | "linha" | "fileira";
  /** O que sobrou em branco no fim da página de antes. */
  sobra: number;
}
export interface Divisao { quebras: Quebra[]; alturas: number[] }

const FOLGA = 0.75;
/** Menos linhas do que isto não ficam sozinhas no pé nem no alto da página. */
const MINIMO = 2;

export function dividir(blocos: BlocoMedido[], util: number): Divisao {
  const quebras: Quebra[] = [];
  const alturas: number[] = [];
  if (!blocos.length || util <= 0) return { quebras, alturas: [Math.max(0, util)] };
  let inicio = blocos[0].topo; // onde começa a página atual
  let fim = inicio;            // até onde vai o conteúdo dela
  let primeiro = 0;            // o primeiro bloco dela
  const cortar = (pos: number, onde: Quebra["onde"], topo: number) => {
    alturas.push(Math.max(util, fim - inicio));
    quebras.push({ pos, onde, sobra: Math.max(0, inicio + util - fim) });
    inicio = topo;
    fim = topo;
  };
  const cortarAntes = (i: number) => {
    fim = blocos[i - 1].base;
    cortar(blocos[i].pos, blocos[i].tipo === "fileira" ? "fileira" : "bloco", blocos[i].topo);
    primeiro = i;
  };
  let i = 0;
  while (i < blocos.length) {
    const b = blocos[i];
    if (i > primeiro && (b.antes || b.tipo === "folha" || blocos[i - 1].tipo === "folha")) cortarAntes(i);
    const limite = () => inicio + util + FOLGA;
    if (b.base <= limite()) { fim = b.base; i++; continue; }

    // Não cabe: o título que ficou logo acima vai junto para a página seguinte.
    const levar = () => {
      let k = i;
      while (k - 1 > primeiro && blocos[k - 1].tipo === "titulo") k--;
      cortarAntes(k);
      i = k;
    };
    const linhas = b.tipo === "texto" ? b.linhas?.() ?? [] : [];
    if (linhas.length < MINIMO * 2 && linhas.length <= 3) {
      // Bloco que não se corta (ou parágrafo curto demais para cortar).
      if (i > primeiro) { levar(); continue; }
      fim = b.base;
      i++;
      continue;
    }
    let de = 0;
    let mudou = false;
    for (;;) {
      let cabem = 0;
      while (de + cabem < linhas.length && linhas[de + cabem].base <= limite()) cabem++;
      const faltam = linhas.length - de;
      if (cabem >= faltam) break;
      let corte = Math.min(cabem, faltam - MINIMO);
      if (corte < MINIMO) {
        if (de === 0 && i > primeiro) { levar(); mudou = true; break; }
        corte = Math.max(1, cabem);
      }
      fim = linhas[de + corte - 1].base;
      const prox = linhas[de + corte];
      cortar(prox.pos, "linha", prox.topo);
      primeiro = i;
      de += corte;
    }
    if (mudou) continue;
    fim = b.base;
    i++;
  }
  alturas.push(Math.max(util, fim - inicio));
  return { quebras, alturas };
}
