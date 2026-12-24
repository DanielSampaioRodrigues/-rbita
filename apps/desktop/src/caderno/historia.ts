// O desfazer do caderno: cada página guarda os passos dela, com a vez em que aconteceram,
// para o botão voltar sempre a última coisa feita, em qualquer página.
import { cenaVazia, type Cena } from "@orbita/caderno";

export interface Historia { pilha: Cena[]; vez: number[]; i: number }

/** Quantos passos cada página guarda. */
const PASSOS = 50;

export function comPasso(h: Historia | undefined, nova: Cena, vez: number): Historia {
  const at = h ?? { pilha: [cenaVazia()], vez: [0], i: 0 };
  const pilha = [...at.pilha.slice(0, at.i + 1), nova], vezes = [...at.vez.slice(0, at.i + 1), vez];
  const corte = Math.max(0, pilha.length - PASSOS);
  return { pilha: pilha.slice(corte), vez: vezes.slice(corte), i: pilha.length - 1 - corte };
}

/** Acabou de escrever: criar a caixa e escrever nela contam como um passo só, e a caixa que
 *  ficou em branco (e sumiu) não deixa passo nenhum. */
export function comTextoPronto(h: Historia | undefined, nova: Cena, textoId: string, vez: number): Historia {
  if (!h) return comPasso(h, nova, vez);
  const topo = h.pilha[h.i], antes = h.pilha[h.i - 1];
  const tem = (c: Cena) => c.elementos.some((e) => e.id === textoId);
  const recemCriado = topo.elementos.some((e) => e.id === textoId && e.tipo === "texto" && !e.texto);
  if (JSON.stringify(topo) === JSON.stringify(nova)) return h;
  if (!antes || tem(antes) || !recemCriado) return comPasso(h, nova, vez);
  const pilha = h.pilha.slice(0, h.i), vezes = h.vez.slice(0, h.i);
  if (JSON.stringify(antes.elementos) === JSON.stringify(nova.elementos)) return { pilha, vez: vezes, i: h.i - 1 };
  return { pilha: [...pilha, nova], vez: [...vezes, vez], i: h.i };
}

/** Em que página está o próximo passo a desfazer (o mais recente) ou a refazer (o primeiro desfeito). */
export function paginaDoPasso(todas: Record<string, Historia>, passo: -1 | 1): string | null {
  let melhor: string | null = null, vez = passo < 0 ? -Infinity : Infinity;
  for (const [id, h] of Object.entries(todas)) {
    if (passo < 0 ? h.i <= 0 : h.i >= h.pilha.length - 1) continue;
    const v = passo < 0 ? h.vez[h.i] : h.vez[h.i + 1];
    if (passo < 0 ? v > vez : v < vez) { melhor = id; vez = v; }
  }
  return melhor;
}
