// O anel do dia (contas puras, testáveis): as 24 horas num círculo, com o meio-dia em cima e a
// meia-noite embaixo. A manhã sobe pela esquerda e a tarde desce pela direita, como o sol.
import type { Ocorrencia } from "../agenda/datas";

/** Hora do dia como número: 14h30 = 14.5. */
export const horaDecimal = (d: Date): number => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;

/** "14:30" a partir de 14.5. */
export function horaTexto(h: number): string {
  const total = Math.round(h * 60);
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Onde fica a hora `h` num círculo de raio `r` e centro (c, c). */
export function ponto(h: number, r: number, c: number): [number, number] {
  const a = ((h - 12) / 24) * 2 * Math.PI;
  return [c + r * Math.sin(a), c - r * Math.cos(a)];
}

/** Caminho SVG do arco que vai da hora h1 à hora h2, no sentido do relógio (pode cruzar a meia-noite). */
export function arco(h1: number, h2: number, r: number, c: number): string {
  const p = ponto(h1, r, c), q = ponto(h2, r, c);
  const grande = ((h2 - h1 + 24) % 24) > 12 ? 1 : 0;
  return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${r} ${r} 0 ${grande} 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
}

/** Um compromisso com hora, pronto para virar arco. */
export interface Faixa { id: string; titulo: string; ini: number; fim: number; cor: string | null }

/** Tamanho mínimo de um arco (meia hora): compromisso curto ou sem fim ainda precisa aparecer. */
export const FAIXA_MINIMA = 0.5;

/**
 * Os compromissos com hora de um dia, cortados nas bordas do dia e em ordem. Os de dia inteiro
 * ficam de fora (não têm lugar no anel; a tela mostra à parte).
 */
export function faixasDoDia(ocorrencias: Ocorrencia[], dia: Date): Faixa[] {
  const ini0 = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate()).getTime();
  const fim0 = ini0 + 24 * 3600_000;
  const faixas: Faixa[] = [];
  for (const o of ocorrencias) {
    if (o.evento.diaInteiro) continue;
    const a = o.inicio.getTime(), b = o.fim?.getTime() ?? a;
    if (b < ini0 || a >= fim0) continue;
    const ini = Math.max(0, (a - ini0) / 3600_000);
    const fim = Math.min(24, Math.max((b - ini0) / 3600_000, ini + FAIXA_MINIMA));
    faixas.push({ id: `${o.evento.id}:${o.dia}`, titulo: o.evento.titulo, ini, fim, cor: (o.evento as { cor?: string | null }).cor ?? null });
  }
  return faixas.sort((x, y) => x.ini - y.ini);
}

export type Situacao = { tipo: "em"; faixa: Faixa } | { tipo: "livreAte"; hora: number } | { tipo: "livre" };

/** O que está acontecendo agora: dentro de um compromisso, livre até o próximo, ou livre o resto do dia. */
export function situacaoDe(faixas: Faixa[], agora: number): Situacao {
  const em = faixas.find((f) => f.ini <= agora && agora < f.fim);
  if (em) return { tipo: "em", faixa: em };
  const proxima = faixas.find((f) => f.ini > agora);
  return proxima ? { tipo: "livreAte", hora: proxima.ini } : { tipo: "livre" };
}
