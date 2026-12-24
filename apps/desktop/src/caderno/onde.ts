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
}

const CHAVE = "caderno.onde";
const ehOnde = (v: unknown): v is OndeParou => {
  const o = v as Partial<OndeParou> | null;
  return !!o && typeof o === "object" && typeof o.pagina === "string" && typeof o.n === "number" && typeof o.total === "number" && typeof o.quando === "number" && (o.vista === undefined || ehArea(o.vista));
};

export async function lerOnde(): Promise<Record<string, OndeParou>> {
  const v = await api.lerValor(CHAVE).catch(() => null);
  return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, OndeParou] => ehOnde(e[1]))) : {};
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
