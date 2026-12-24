// A numeração dos títulos (NBR 6024: 1, 1.1, 1.1.1, sem ponto depois do número) e os
// títulos que não levam número e ficam no centro (Resumo, Sumário, Referências...).
import type { Node as No } from "@tiptap/pm/model";
import { semAcento } from "./estilos";

const SEM_NUMERO = [
  "errata", "agradecimento", "agradecimentos", "dedicatoria", "epigrafe", "resumo", "abstract", "resumen", "resume", "sumario", "referencias", "referencias bibliograficas",
  "glossario", "indice", "lista de ilustracoes", "lista de figuras", "lista de tabelas", "lista de quadros", "lista de graficos", "lista de abreviaturas", "lista de siglas",
  "lista de abreviaturas e siglas", "lista de simbolos", "references",
];
/** Título sem número: os de antes e de depois do texto, os apêndices e os anexos. */
export function tituloSemNumero(texto: string): boolean {
  const t = semAcento(texto).trim().replace(/[.:]+$/, "").replace(/\s+/g, " ");
  return SEM_NUMERO.includes(t) || /^(apendice|anexo)s?(\s+[a-z]{1,2})?(\s*[-–—:].*)?$/.test(t);
}
/** Os que vêm antes do texto: a numeração das páginas só aparece depois deles. */
const ANTES = /^(errata|agradecimentos?|dedicatoria|epigrafe|resumo|abstract|resumen|resume|sumario|lista de .+)$/;
export const tituloAntesDoTexto = (texto: string) => ANTES.test(semAcento(texto).trim().replace(/[.:]+$/, ""));

/** Número que a pessoa já tinha escrito no título ("2.1 Método", "3 - Resultados"). */
export const NUMERO_ESCRITO = /^\s*\d{1,2}(\.\d{1,2}){0,4}\s*[.)\-–—]?\s+(?=\p{L})/u;

export interface NumeroDeTitulo { pos: number; numero: string; nivel: number }

/** O número de cada título do documento, na ordem. */
export function numerosDosTitulos(doc: No): NumeroDeTitulo[] {
  const conta = [0, 0, 0, 0, 0];
  const saida: NumeroDeTitulo[] = [];
  doc.forEach((no, pos) => {
    if (no.type.name !== "heading" || no.attrs.estilo === "titulo" || !no.textContent.trim() || tituloSemNumero(no.textContent)) return;
    const nivel = Math.min(5, Math.max(1, Number(no.attrs.level) || 1));
    conta[nivel - 1]++;
    conta.fill(0, nivel);
    // Pulou um nível (um 1.1.1 logo depois do 1): conta como o primeiro do nível que faltou.
    for (let i = 0; i < nivel; i++) if (!conta[i]) conta[i] = 1;
    saida.push({ pos, numero: conta.slice(0, nivel).join("."), nivel });
  });
  return saida;
}
