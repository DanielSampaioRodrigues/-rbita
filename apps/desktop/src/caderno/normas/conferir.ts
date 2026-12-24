// "O que falta" num trabalho: olha o texto e devolve avisos curtos, sem mexer em nada.
// É ajuda de conferência, não nota: a norma e o professor têm a palavra final.
import type { JSONContent } from "@tiptap/core";
import { semAcento } from "../editor/estilos";
import { textoDe } from "./formatar";
import type { IdNorma, Regras } from "./regras";
import type { DadosTrabalho } from "./trabalho";

export type Aviso =
  | { tipo: "capa"; campos: string[] }
  | { tipo: "secao"; nome: "introducao" | "conclusao" | "referencias" | "resumo" | "palavrasChave" }
  | { tipo: "resumo"; palavras: number; minimo: number; maximo: number }
  | { tipo: "citada"; nomes: string[] }
  | { tipo: "naoCitada"; nomes: string[] }
  | { tipo: "semPagina"; trechos: string[] }
  | { tipo: "maiusculas"; trechos: string[] }
  | { tipo: "refOutraNorma"; usa: IdNorma }
  | { tipo: "figura"; quantas: number }
  | { tipo: "marcaTexto" };

const chave = (s: string) => semAcento(s).trim().replace(/[.:]+$/, "").replace(/\s+/g, " ");
const palavras = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
const L = "A-ZÀ-ÖØ-Þ", l = "a-zà-öø-ÿ";
/** (Silva, 2020), (Silva; Souza, 2020, p. 3), (IBGE, 2011), (SILVA, 2020) */
const ENTRE = new RegExp(`\\(([${L}][^()]{1,140}?),\\s*((?:1[5-9]|20)\\d{2})[a-z]?([^()]*)\\)`, "g");
/** Silva (2020), Silva e Souza (2020, p. 3) */
const FORA = new RegExp(`([${L}][${l}${L}'’-]{2,}(?:\\s+et al\\.?|(?:,| e| &)\\s+[${L}][${l}${L}'’-]{2,})*)\\s+\\(((?:1[5-9]|20)\\d{2})[a-z]?([^()]*)\\)`, "g");

export interface Citacao { nomes: string[]; ano: string; trecho: string; resto: string; entre: boolean }
export function citacoesDoTexto(texto: string): Citacao[] {
  const saida: Citacao[] = [];
  const nomesDe = (s: string) => s.replace(/\s+et al\.?/g, "").replace(/^(cf\.|ver|apud)\s+/i, "").split(/;|,| e | & /).map((x) => x.trim()).filter((x) => x && !/^\d/.test(x));
  for (const m of texto.matchAll(ENTRE)) saida.push({ nomes: nomesDe(m[1]), ano: m[2], trecho: m[0], resto: m[3], entre: true });
  for (const m of texto.matchAll(FORA)) saida.push({ nomes: nomesDe(m[1]), ano: m[2], trecho: m[0], resto: m[3], entre: false });
  return saida;
}

export function conferir(doc: JSONContent, id: IdNorma, regras: Regras, trabalho: DadosTrabalho | null): Aviso[] {
  const avisos: Aviso[] = [];
  const blocos = (doc.content ?? []).filter((n) => n.type !== "folhaInteira" && n.type !== "sumario");
  const temCapa = (doc.content ?? []).some((n) => n.type === "folhaInteira");
  if (temCapa && trabalho) {
    const pede: (keyof DadosTrabalho)[] = id === "abnt" ? ["instituicao", "autores", "titulo", "cidade", "ano"] : ["autores", "titulo", "instituicao", "ano"];
    const campos = pede.filter((k) => !trabalho[k].trim());
    if (campos.length) avisos.push({ tipo: "capa", campos });
  }
  const titulos = blocos.filter((n) => n.type === "heading").map((n) => chave(textoDe(n)));
  const tem = (re: RegExp) => titulos.some((t) => re.test(t));
  const corpo: string[] = [], refs: string[] = [], resumo: string[] = [];
  let secao = "";
  let imagens = 0, legendas = 0, marca = false;
  const visitar = (n: JSONContent) => {
    if (n.type === "image") imagens++;
    if (n.marks?.some((m) => m.type === "highlight")) marca = true;
    n.content?.forEach(visitar);
  };
  for (const n of blocos) {
    visitar(n);
    if (n.type === "heading") { secao = chave(textoDe(n)); continue; }
    const t = n.type === "bulletList" || n.type === "orderedList" ? (n.content ?? []).map(textoDe).join("\n") : textoDe(n);
    if (n.attrs?.estilo === "legenda" || /^fonte\s*:/i.test(t)) { if (/^(figura|gr[áa]fico|imagem|foto|mapa|esquema|quadro|tabela|fluxograma)/i.test(t)) legendas++; continue; }
    if (/^(referencias|bibliografia|references)/.test(secao)) refs.push(...t.split("\n").filter((x) => x.trim()));
    else if (secao === "resumo") resumo.push(t);
    else corpo.push(t);
  }
  if (id === "abnt") {
    if (!tem(/introducao/)) avisos.push({ tipo: "secao", nome: "introducao" });
    if (!tem(/conclus|consideracoes finais/)) avisos.push({ tipo: "secao", nome: "conclusao" });
    if (temCapa && !tem(/^resumo$/)) avisos.push({ tipo: "secao", nome: "resumo" });
  }
  if (!refs.length) avisos.push({ tipo: "secao", nome: "referencias" });
  if (resumo.length) {
    const p = palavras(resumo.filter((x) => !/^palavras-chave/i.test(x.trim())).join(" "));
    if (p < regras.resumo.minimo || p > regras.resumo.maximo) avisos.push({ tipo: "resumo", palavras: p, minimo: regras.resumo.minimo, maximo: regras.resumo.maximo });
    if (!resumo.some((x) => /palavras-chave/i.test(x))) avisos.push({ tipo: "secao", nome: "palavrasChave" });
  }
  const texto = corpo.join("\n");
  const cits = citacoesDoTexto(texto);
  if (refs.length) {
    const rs = refs.map((x) => semAcento(x));
    // O sobrenome (sem "Júnior") tem que aparecer numa referência do mesmo ano.
    const sobrenome = (n: string) => semAcento(n).replace(/\b(junior|filho|neto)\b/g, "").trim();
    const falta = new Set<string>();
    for (const c of cits) if (!rs.some((x) => x.includes(c.ano) && c.nomes.length && x.includes(sobrenome(c.nomes[0])))) falta.add(`${c.nomes[0]}, ${c.ano}`);
    if (falta.size) avisos.push({ tipo: "citada", nomes: [...falta].slice(0, 12) });
    const sobra = refs.filter((x) => { const k = semAcento(x); const ano = /(1[5-9]|20)\d{2}/.exec(k)?.[0]; return !cits.some((c) => c.nomes.length && k.includes(sobrenome(c.nomes[0])) && (!ano || k.includes(c.ano))); });
    if (sobra.length) avisos.push({ tipo: "naoCitada", nomes: sobra.map((x) => x.split(/[.(]/)[0].trim().slice(0, 50)).slice(0, 12) });
  }
  const semPagina: string[] = [];
  for (const m of texto.matchAll(new RegExp(`[“"]([^”"]{25,}?)[”"]\\s*(\\([^()]*(?:1[5-9]|20)\\d{2}[^()]*\\))`, "g"))) if (!/p{1,2}\.\s*\d|local\.|par\.|cap\.|art\.|min|\d+\s*s\b/i.test(m[2])) semPagina.push(m[2]);
  if (semPagina.length) avisos.push({ tipo: "semPagina", trechos: [...new Set(semPagina)].slice(0, 8) });
  if (id === "abnt") {
    // Sobrenome todo em maiúsculas dentro dos parênteses era a regra até 2023. Sigla continua em maiúsculas.
    const pessoas = new Set(refs.flatMap((x) => [...x.matchAll(new RegExp(`(?:^|;\\s*)([${L}]{3,})(?:\\s+[${L}]+)*,\\s*[${L}][${l}.]`, "g"))].map((m) => m[1])));
    const m = cits.filter((c) => c.entre && c.nomes.some((n) => pessoas.has(n.split(" ")[0]))).map((c) => c.trecho);
    if (m.length) avisos.push({ tipo: "maiusculas", trechos: [...new Set(m)].slice(0, 8) });
  }
  // As referências ficam como a pessoa escreveu: "SILVA, Ana." é o jeito da ABNT, "Silva, A. (2020)" o da APA.
  const naAbnt = refs.filter((x) => new RegExp(`^\\s*[${L}]{3,}(\\s[${L}]+)*,\\s*[${L}]`).test(x)).length, naApa = refs.filter((x) => /^[^()]{3,200}\((1[5-9]|20)\d{2}[a-z]?[^)]*\)\./.test(x)).length;
  if (refs.length && (id === "apa" ? naAbnt : naApa) * 2 > refs.length) avisos.push({ tipo: "refOutraNorma", usa: id === "apa" ? "abnt" : "apa" });
  if (imagens > legendas) avisos.push({ tipo: "figura", quantas: imagens - legendas });
  if (marca) avisos.push({ tipo: "marcaTexto" });
  return avisos;
}
