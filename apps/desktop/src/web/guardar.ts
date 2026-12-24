// Se a versão de navegador está conseguindo guardar os dados no aparelho. Falhar em silêncio
// seria o pior caso: a pessoa continua escrevendo e perde tudo ao fechar.
import { useSyncExternalStore } from "react";

export interface FalhaAoGuardar { motivo: "espaco" | "outro"; desde: number }
let falha: FalhaAoGuardar | null = null;
let tentar: () => Promise<void> = async () => {};
const ouvintes = new Set<() => void>();

export function registrarTentar(f: () => Promise<void>) { tentar = f; }
export const tentarGuardar = () => tentar();
export function guardou() { if (falha) { falha = null; ouvintes.forEach((o) => o()); } }
export function naoGuardou(e: unknown) {
  const nome = (e as { name?: string } | null)?.name ?? "";
  falha = { motivo: nome === "QuotaExceededError" ? "espaco" : "outro", desde: falha?.desde ?? Date.now() };
  ouvintes.forEach((o) => o());
}
/** Há algo na memória que o aparelho não conseguiu guardar? */
export const faltaGuardar = () => falha !== null;
export const useFalhaAoGuardar = () => useSyncExternalStore((o) => { ouvintes.add(o); return () => ouvintes.delete(o); }, () => falha);
