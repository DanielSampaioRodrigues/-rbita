// A conta do ciclo menstrual: só dias, sem prever fertilidade e sem chamar nada de atraso.
import type { Ficha } from "../api";
import { chaveMais, diasEntre } from "../agenda/datas";

export interface DadosCiclo { /** Primeiro dia, "AAAA-MM-DD". */ inicio: string; /** Último dia, se a pessoa marcou. */ fim?: string }
export type Ciclo = Ficha<DadosCiclo>;

/** Sem ciclos anteriores para comparar, o de costume entre as pessoas. */
export const TOTAL_PADRAO = 28;
const SANGRA_PADRAO = 5;
/** Intervalo fora disso é provavelmente um começo que ficou sem marcar: não entra na média. */
const MENOR = 15, MAIOR = 60;
/** Passado este tanto de dias, a conta deixa de fazer sentido e a tela só oferece marcar. */
export const DIAS_SEM_CONTA = 90;
const ULTIMOS = 6;

const media = (ns: number[]) => ns.reduce((s, n) => s + n, 0) / ns.length;

/** Do mais antigo ao mais novo, sem datas no futuro nem repetidas. */
export function emOrdem(cs: Ciclo[], hoje: string): Ciclo[] {
  const vistos = new Set<string>();
  return [...cs].sort((a, b) => a.dados.inicio.localeCompare(b.dados.inicio))
    .filter((c) => c.dados.inicio && c.dados.inicio <= hoje && !vistos.has(c.dados.inicio) && vistos.add(c.dados.inicio));
}

/** Os intervalos entre um começo e o seguinte que valem para a média (os últimos seis). */
export function intervalos(ordenados: Ciclo[]): number[] {
  return ordenados.slice(1).map((c, i) => diasEntre(ordenados[i].dados.inicio, c.dados.inicio)).filter((n) => n >= MENOR && n <= MAIOR).slice(-ULTIMOS);
}

export interface ContaDoCiclo {
  /** Dia do ciclo, começando em 1. */
  dia: number;
  /** Tamanho do ciclo, pela média da pessoa (ou 28). */
  total: number;
  /** Quantos dias marcar como menstruação neste ciclo. */
  sangra: number;
  /** Começou e ela ainda não marcou o fim. */
  aberto: boolean;
  /** A janela em que a próxima deve vir. */
  de: string; ate: string;
  /** Hoje já passou da janela. */
  passou: boolean;
  /** Em quantos ciclos a conta se apoia (0: usa o padrão). */
  base: number;
}

export function contar(cs: Ciclo[], hoje: string): ContaDoCiclo | null {
  const ord = emOrdem(cs, hoje);
  const ultimo = ord[ord.length - 1];
  if (!ultimo) return null;
  const dia = diasEntre(ultimo.dados.inicio, hoje) + 1;
  if (dia > DIAS_SEM_CONTA) return null;
  const ints = intervalos(ord);
  const total = ints.length ? Math.round(media(ints)) : TOTAL_PADRAO;
  // Quanto menos ciclos (ou quanto mais eles variam), mais larga a janela.
  const desvio = ints.length ? Math.sqrt(media(ints.map((n) => (n - media(ints)) ** 2))) : 0;
  const margem = ints.length < 3 ? 4 : Math.min(7, Math.max(2, Math.ceil(desvio * 1.5)));
  const duracoes = ord.filter((c) => c.dados.fim).map((c) => diasEntre(c.dados.inicio, c.dados.fim!) + 1).filter((n) => n > 0 && n < 15).slice(-ULTIMOS);
  const costume = duracoes.length ? Math.round(media(duracoes)) : SANGRA_PADRAO;
  const fim = ultimo.dados.fim;
  const de = chaveMais(ultimo.dados.inicio, total - margem), ate = chaveMais(ultimo.dados.inicio, total + margem);
  return { dia, total, sangra: fim ? diasEntre(ultimo.dados.inicio, fim) + 1 : Math.min(dia, costume), aberto: !fim, de, ate, passou: hoje > ate, base: ints.length };
}
