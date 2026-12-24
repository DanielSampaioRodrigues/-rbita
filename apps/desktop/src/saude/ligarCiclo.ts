// A pessoa acompanha o ciclo menstrual? Fica no cofre, não no aparelho.
import { criarLoja } from "../valores";

/** `null`: ainda não disse. A oferta aparece uma vez só. */
export interface PreferenciaCiclo { ligado: boolean | null }

export const lojaCiclo = criarLoja<PreferenciaCiclo>({
  chave: "saude.ciclo",
  vazio: () => ({ ligado: null }),
  validar: (b) => ({ ligado: typeof (b as PreferenciaCiclo | null)?.ligado === "boolean" ? (b as PreferenciaCiclo).ligado : null }),
});
export const ligarCiclo = (ligado: boolean) => lojaCiclo.mudar(() => ({ ligado }));
