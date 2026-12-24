// Onde a pessoa parou em cada caderno (a página e quando), para abrir ali e para a estante
// dizer "Você parou aqui". Fica no cofre de valores, sem mudar o banco.
import { api } from "../api";
import { ehArea, type Area } from "./lugares";

export interface OndeParou {
  /** Id da página. */
  pagina: string;
  /** Número dela e quantas havia (para mostrar "página 3 de 5" sem abrir o caderno). */
  n: number; total: number;
  quando: number;
  /** Quadro infinito: o pedaço que estava na tela (em unidades do quadro). */
  vista?: Area;
  /** Documento: a posição do texto que estava no alto da tela. */
  pos?: number;
}

const CHAVE = "caderno.onde";
const ehOnde = (v: unknown): v is OndeParou => {
  const o = v as Partial<OndeParou> | null;
  return !!o && typeof o === "object" && typeof o.pagina === "string" && typeof o.n === "number" && typeof o.total === "number" && typeof o.quando === "number" && (o.vista === undefined || ehArea(o.vista)) && (o.pos === undefined || typeof o.pos === "number");
};

export async function lerOnde(): Promise<Record<string, OndeParou>> {
  const v = await api.lerValor(CHAVE).catch(() => null);
  return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, OndeParou] => ehOnde(e[1]))) : {};
}

/** O texto a partir do bloco em que uma posição do editor cai (para a estante mostrar onde a
 *  pessoa parou). Conta como o editor: cada letra vale 1 e cada bloco, mais 2. */
export function aPartirDe(html: string, pos: number): string {
  if (!html || pos < 1 || typeof DOMParser === "undefined") return html;
  const blocos = [...new DOMParser().parseFromString(html, "text/html").body.children];
  const eBloco = (e: Element) => /^(P|H[1-6]|UL|OL|LI|BLOCKQUOTE|TABLE|TBODY|TR|TD|TH|DIV|SECTION|DETAILS|SUMMARY)$/.test(e.tagName);
  const tamanho = (e: Element): number => {
    if (e.matches("hr, img, nav")) return 1;
    if (e.tagName === "TBODY" || e.tagName === "COLGROUP") return [...e.children].reduce((n, f) => n + tamanho(f), 0);
    const filhos = [...e.children].filter(eBloco);
    return 2 + (filhos.length ? filhos.reduce((n, f) => n + tamanho(f), 0) : (e.textContent?.length ?? 0) + e.querySelectorAll("br, img").length);
  };
  let soma = 0, i = 0;
  while (i < blocos.length - 1 && soma + tamanho(blocos[i]) <= pos) soma += tamanho(blocos[i++]);
  return blocos.slice(i).map((b) => b.outerHTML).join("");
}

// Uma gravação de cada vez: duas trocas seguidas não apagam uma à outra.
let fila: Promise<unknown> = Promise.resolve();
export function gravarOnde(cadernoId: string, onde: OndeParou): Promise<void> {
  const p = fila.then(async () => { await api.gravarValor(CHAVE, { ...(await lerOnde()), [cadernoId]: onde }); });
  fila = p.catch(() => {});
  return p;
}

/** O caderno mexido por último, entre os que ainda existem. */
export function ultimoCaderno(onde: Record<string, OndeParou>, existem: string[]): string | null {
  let melhor: string | null = null;
  for (const id of existem) if (onde[id] && (!melhor || onde[id].quando > onde[melhor].quando)) melhor = id;
  return melhor;
}

/** "hoje", "ontem", "segunda" (até seis dias atrás) ou "3 de nov.". */
export function quandoFoi(ms: number, agora = new Date()): string {
  const d = new Date(ms);
  const zero = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((zero(agora) - zero(d)) / 86_400_000);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 7) return d.toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(d.getFullYear() !== agora.getFullYear() ? { year: "numeric" } : {}) });
}
