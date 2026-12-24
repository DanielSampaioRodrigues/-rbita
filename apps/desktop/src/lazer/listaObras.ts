// As obras do Lazer: filmes, séries, discos e livros que a pessoa quer conhecer ou já guardou.
import type { Ficha } from "../api";
import { maiuscula, novaFicha, semAcento } from "../fichas";

export const ESPECIES = ["filme", "serie", "disco", "livro"] as const;
export type EspecieObra = (typeof ESPECIES)[number];
export const ESTADOS = ["quero", "indo", "feito", "gostei", "favorito"] as const;
export type EstadoObra = (typeof ESTADOS)[number];
export interface DadosObra {
  especie: EspecieObra;
  /** Direção, artista ou autoria. */
  quem: string;
  indicou: string;
  /** Onde parou, para quem está no meio. */
  parei: string;
  /** Posição em CORES. */
  cor: number;
}
export type Obra = Ficha<DadosObra>;
export type Filtro = "tudo" | EspecieObra | "favoritos";

/** Tintas das capas: escuras o bastante para o nome em branco ficar legível. */
export const CORES = ["#7d3a34", "#3f5f55", "#2f4468", "#8a5a2b", "#35606e", "#54603a", "#5d4470", "#434858"];

/** A cor inicial sai do nome: a mesma obra sempre nasce com a mesma capa. */
export const corDe = (nome: string) => [...semAcento(nome)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % CORES.length;

export const obraNova = (especie: EspecieObra, titulo = "", dados: Partial<DadosObra> = {}): Obra =>
  novaFicha<DadosObra>("obra", titulo, { especie, quem: "", indicou: "", parei: "", cor: titulo ? corDe(titulo) : -1, ...dados }, { estado: "quero" });

/** Quem está no meio vem primeiro (retomar), depois o que quer conhecer, os favoritos e o resto; em cada grupo, o mais novo antes. */
const PESO: Record<string, number> = { indo: 0, quero: 1, favorito: 2, gostei: 3, feito: 4 };
export const mostrar = (os: Obra[], filtro: Filtro) =>
  os.filter((o) => filtro === "tudo" || (filtro === "favoritos" ? o.estado === "favorito" : o.dados.especie === filtro))
    .sort((a, b) => (PESO[a.estado] ?? 5) - (PESO[b.estado] ?? 5) || b.criadoEm - a.criadoEm || a.titulo.localeCompare(b.titulo));

/** Uma obra que a pessoa quer conhecer, ao acaso, sem repetir a última sugerida. */
export function sortear(os: Obra[], ultima: string | null, acaso = Math.random()): Obra | null {
  const quero = os.filter((o) => o.estado === "quero"), outras = quero.filter((o) => o.id !== ultima);
  const de = outras.length ? outras : quero;
  return de[Math.floor(acaso * de.length)] ?? null;
}

const ESPECIE_DITA: [RegExp, EspecieObra][] = [
  [/^(?:(?:quero |preciso )?(?:ver|assistir|rever|conhecer) )?(?:o |a |os |as |um |uma )?(?:filme|documentário|documentario)s?:? /i, "filme"],
  [/^(?:(?:quero |preciso )?(?:ver|assistir|rever|conhecer) )?(?:o |a |os |as |um |uma )?(?:série|serie|novela|anime)s?:? /i, "serie"],
  [/^(?:(?:quero |preciso )?(?:ouvir|escutar|conhecer) )?(?:o |a |os |as |um |uma )?(?:disco|álbum|album)s?:? /i, "disco"],
  [/^(?:(?:quero |preciso )?ler )?(?:o |a |os |as |um |uma )?livros?:? /i, "livro"],
  [/^(?:quero |preciso )?assistir(?: a| ao| à)? /i, "filme"],
  [/^(?:quero |preciso )?(?:ouvir|escutar) /i, "disco"],
];
const INDICACAO = /[\s,.(-]+(?:indicaç(?:ão|ao)|indicad[oa]|recomendad[oa]|recomendaç(?:ão|ao)|dica)\s+(?:d[aoe]s?|pel[ao]s?|por)\s+(.+?)\)?\s*$/i;

/** Lê "assistir Bacurau, indicação da Bia" ou "disco Transa". null: não parece uma obra. */
export function lerObra(texto: string): { titulo: string; especie: EspecieObra; indicou: string } | null {
  let v = texto.trim();
  const achou = ESPECIE_DITA.find(([r]) => r.test(v));
  if (!achou) return null;
  v = v.replace(achou[0], "");
  const ind = INDICACAO.exec(v);
  if (ind) v = v.slice(0, ind.index);
  const titulo = maiuscula(v.trim().replace(/^["“]|["”]$/g, "").trim());
  // "filme com a Bia" ou "livro da biblioteca" fala de outra coisa, não do nome de uma obra.
  if (titulo.length < 2 || /^(com|da|do|de|na|no|para|pra|que) /i.test(titulo)) return null;
  return { titulo, especie: achou[1], indicou: ind ? ind[1].trim() : "" };
}
