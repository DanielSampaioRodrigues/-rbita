// Fichas: os registros simples de Compras, Saúde (exames, vacinas, ciclo), Pets, Lazer e da lista do Hoje.
// Cada espaço diz o que guarda em `dados`; o banco só conhece o tipo, o nome e o estado.
import { useEffect, useState } from "react";
import { api, type Ficha, type EspecieFicha } from "./api";
import { useMudancas } from "./dados";

/** Uma ficha nova, pronta para `api.salvarFicha`. */
export function novaFicha<D extends object>(tipo: EspecieFicha, titulo: string, dados: D, resto: Partial<Omit<Ficha, "dados">> = {}): Ficha<D> {
  return { id: "", tipo, titulo, notas: "", estado: "", paiId: null, criadoEm: 0, alteradoEm: 0, ...resto, dados };
}

/** As fichas de um tipo, sempre atualizadas. `null` enquanto carrega. */
export function useFichas<D extends object>(tipo: EspecieFicha): Ficha<D>[] | null {
  const mudancas = useMudancas();
  const [lista, setLista] = useState<Ficha<D>[] | null>(null);
  useEffect(() => {
    let vivo = true;
    api.listarFichas<D>(tipo).then((l) => vivo && setLista(l), () => vivo && setLista((l) => l ?? []));
    return () => { vivo = false; };
  }, [tipo, mudancas]);
  return lista;
}

/** Texto sem acento e em minúsculas, para comparar nomes. */
export const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Primeira letra maiúscula, o resto como a pessoa escreveu. */
export const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
