// Procurar regras novas da ABNT e da APA. O arquivo fica no site público do Órbita; o
// pedido não leva nada da pessoa. Achar uma regra nova não muda documento nenhum: a
// pessoa vê o que mudou e decide (princípio 1).
import { useSyncExternalStore } from "react";
import { api, MODO_WEB } from "../../api";
import { lerNormas, NORMAS_DO_APP, type PacoteNormas } from "./regras";

const CHAVE = "normas-academicas";
const ENDERECO = "https://danielsampaiorodrigues.github.io/orbita-versoes/app/normas.json";

let guardadas: PacoteNormas | null = null;
let carregado: Promise<void> | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((o) => o());

/** As mais novas entre as que vêm no app e as que a pessoa já aceitou. */
export function normasAtuais(): PacoteNormas {
  return guardadas && guardadas.versao > NORMAS_DO_APP.versao ? guardadas : NORMAS_DO_APP;
}
export function carregarNormas(): Promise<void> {
  carregado ??= api.lerValor(CHAVE).then((v) => { guardadas = lerNormas(v); avisar(); }, () => { carregado = null; });
  return carregado;
}
export function useNormas(): PacoteNormas {
  void carregarNormas();
  return useSyncExternalStore((o) => { ouvintes.add(o); return () => ouvintes.delete(o); }, normasAtuais, normasAtuais);
}

/** Busca o arquivo publicado. Devolve as regras novas, ou null se já temos as últimas. */
export async function procurarNormas(): Promise<PacoteNormas | null> {
  await carregarNormas();
  const r = await fetch(MODO_WEB ? "./normas.json" : ENDERECO, { cache: "no-store" });
  if (!r.ok) throw new Error(`normas.json: ${r.status}`);
  const novas = lerNormas(await r.json());
  if (!novas) throw new Error("normas.json");
  return novas.versao > normasAtuais().versao ? novas : null;
}
export async function guardarNormas(p: PacoteNormas): Promise<void> {
  guardadas = p;
  avisar();
  await api.gravarValor(CHAVE, p);
}
