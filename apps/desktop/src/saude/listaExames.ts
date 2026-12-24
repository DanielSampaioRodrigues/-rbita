// Exames e vacinas: o que está marcado, o que espera resultado e o que já está guardado.
import type { Ficha } from "../api";
import type { ComAgenda } from "../agenda/fichaNaAgenda";

/** "marcado": falta fazer. "esperando": já fez, falta o resultado. "pronto": com o resultado. */
export type EstadoExame = "marcado" | "esperando" | "pronto";
export interface DadosExame extends ComAgenda { preparo: string }
export interface DadosVacina extends ComAgenda { /** Quando tomou ("" se ainda não tomou). A próxima dose fica em `data`. */ tomada: string }
export type Exame = Ficha<DadosExame>;
export type Vacina = Ficha<DadosVacina>;

const porData = (a: { dados: ComAgenda }, b: { dados: ComAgenda }) => (a.dados.data || "9999").localeCompare(b.dados.data || "9999") || a.dados.hora.localeCompare(b.dados.hora);

/** Faltam fazer: o mais próximo primeiro, os sem data no fim. */
export const marcados = (es: Exame[]) => es.filter((e) => e.estado === "marcado").sort(porData);
/** Já feitos: os que esperam resultado primeiro, depois do mais novo ao mais antigo. */
export const guardados = (es: Exame[]) =>
  es.filter((e) => e.estado !== "marcado").sort((a, b) => Number(b.estado === "esperando") - Number(a.estado === "esperando") || (b.dados.data || "").localeCompare(a.dados.data || ""));

/** Vacinas: as que têm próxima dose (a mais próxima primeiro), depois as já tomadas. */
export const vacinasEmOrdem = (vs: Vacina[]) =>
  [...vs].sort((a, b) => Number(!a.dados.data) - Number(!b.dados.data) || (a.dados.data ? porData(a, b) : (b.dados.tomada || "").localeCompare(a.dados.tomada || "")));

/** O próximo exame ou vacina de hoje em diante, para os resumos. */
export function proximoNaSaude(es: Exame[], vs: Vacina[], hoje: string): { tipo: "exame" | "vacina"; ficha: Exame | Vacina } | null {
  const lista = [
    ...marcados(es).map((ficha) => ({ tipo: "exame" as const, ficha: ficha as Exame | Vacina })),
    ...vs.map((ficha) => ({ tipo: "vacina" as const, ficha: ficha as Exame | Vacina })),
  ].filter((x) => x.ficha.dados.data && x.ficha.dados.data >= hoje);
  return lista.sort((a, b) => porData(a.ficha, b.ficha))[0] ?? null;
}
