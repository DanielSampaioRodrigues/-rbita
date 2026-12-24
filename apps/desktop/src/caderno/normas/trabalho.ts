// Os dados da capa de um trabalho. Ficam guardados no documento, para mudar depois.
export interface DadosTrabalho {
  instituicao: string; curso: string; disciplina: string; autores: string; titulo: string; subtitulo: string;
  natureza: string; orientador: string; cidade: string; ano: string;
}
export const TRABALHO_VAZIO: DadosTrabalho = { instituicao: "", curso: "", disciplina: "", autores: "", titulo: "", subtitulo: "", natureza: "", orientador: "", cidade: "", ano: "" };
export function lerTrabalho(bruto: unknown): DadosTrabalho {
  const b = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  return Object.fromEntries(Object.keys(TRABALHO_VAZIO).map((k) => [k, typeof b[k] === "string" ? (b[k] as string).slice(0, 600) : ""])) as unknown as DadosTrabalho;
}
