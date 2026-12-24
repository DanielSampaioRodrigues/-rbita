// "Formatar em ABNT ou APA": recebe o texto como está e devolve o texto pronto na
// norma, dizendo o que mudou. É uma função pura (sem tela), testada. Nada do que a
// pessoa escreveu some: só a formatação solta, linhas em branco repetidas, os números
// digitados à mão nos títulos (o Órbita põe os certos) e as aspas da citação longa.
import type { JSONContent } from "@tiptap/core";
import { NUMERO_ESCRITO, tituloAntesDoTexto, tituloSemNumero } from "../editor/titulos";
import { semAcento } from "../editor/estilos";
import type { IdNorma, Regras } from "./regras";
import type { DadosTrabalho } from "./trabalho";

export interface OpcoesFormatar { capa: boolean; sumario: boolean; trabalho: DadosTrabalho }
/** Quantas coisas de cada tipo mudaram (para contar à pessoa). */
export interface ResumoFormatar { titulos: number; numeros: number; citacoes: number; referencias: number; legendas: number; soltas: number; linhasEmBranco: number }

const FORMATACAO_SOLTA = new Set(["textStyle", "estiloLetra"]);
const NOMES_DE_SECAO = /^(introducao|conclusao|conclusoes|consideracoes finais|metodologia|metodo|metodos|materiais e metodos|resultados|resultados e discussao|discussao|desenvolvimento|fundamentacao teorica|referencial teorico|revisao de literatura|revisao da literatura|justificativa|objetivos?|problema de pesquisa|hipoteses?|cronograma|analise dos dados)$/;
const LEGENDA = /^(figura|tabela|quadro|gr[áa]fico|imagem|fotografia|foto|mapa|esquema|fluxograma)\s+\d+/i;
const FONTE = /^(fonte|legenda|notas?)\s*:/i;

export const textoDe = (n?: JSONContent): string => (n?.type === "text" ? n.text ?? "" : n?.type === "hardBreak" ? " " : (n?.content ?? []).map(textoDe).join(""));
const vazio = (n: JSONContent) => n.type === "paragraph" && !textoDe(n).trim() && !(n.content ?? []).some((c) => c.type !== "text" && c.type !== "hardBreak");
const chave = (s: string) => semAcento(s).trim().replace(/[.:]+$/, "").replace(/\s+/g, " ");
const palavras = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
const par = (texto: string, attrs: Record<string, unknown> = {}, negrito = false): JSONContent => ({ type: "paragraph", ...(Object.keys(attrs).length ? { attrs } : {}), ...(texto ? { content: [{ type: "text", text: texto, ...(negrito ? { marks: [{ type: "bold" }] } : {}) }] } : {}) });

/** Tira a letra, o tamanho e a cor postos à mão (o negrito e o itálico ficam). */
function limpar(n: JSONContent, r: ResumoFormatar): JSONContent {
  if (n.type === "text") {
    const marks = (n.marks ?? []).filter((m) => !FORMATACAO_SOLTA.has(m.type));
    if (marks.length !== (n.marks ?? []).length) r.soltas++;
    const { marks: _m, ...resto } = n;
    return marks.length ? { ...resto, marks } : resto;
  }
  const content = n.content?.map((c) => limpar(c, r));
  if (n.type !== "paragraph" && n.type !== "heading") return content ? { ...n, content } : n;
  const a = n.attrs ?? {};
  const temImagem = (n.content ?? []).some((c) => c.type === "image");
  const attrs: Record<string, unknown> = {};
  if (n.type === "heading") attrs.level = a.level ?? 1;
  if (a.estilo) attrs.estilo = a.estilo;
  if (a.quebraAntes) attrs.quebraAntes = true;
  if (temImagem) attrs.textAlign = "center";
  if (["entrelinha", "meuEstilo", "capitular", "recuo"].some((k) => a[k])) r.soltas++;
  return { type: n.type, ...(Object.keys(attrs).length ? { attrs } : {}), ...(content ? { content } : {}) };
}

/** Tira um pedaço do começo do texto de um bloco (o número digitado, a aspa). */
function tirarDoComeco(n: JSONContent, qtd: number): JSONContent {
  let falta = qtd;
  const content = (n.content ?? []).flatMap((c) => {
    if (!falta || c.type !== "text") return [c];
    const t = c.text ?? "";
    if (t.length <= falta) { falta -= t.length; return []; }
    const novo = { ...c, text: t.slice(falta) };
    falta = 0;
    return [novo];
  });
  return { ...n, content };
}
const semMarca = (n: JSONContent, tipo: string): JSONContent => ({ ...n, content: n.content?.map((c) => { const marks = c.marks?.filter((m) => m.type !== tipo); const { marks: _m, ...resto } = c; return marks?.length ? { ...resto, marks } : resto; }) });

/** Uma linha comum que está fazendo papel de título? Devolve o nível, ou 0. */
export function pareceTitulo(n: JSONContent): number {
  if (n.type !== "paragraph" || n.attrs?.estilo) return 0;
  const t = textoDe(n).trim();
  if (!t || t.length > 130 || /[,;]$/.test(t) || LEGENDA.test(t) || FONTE.test(t)) return 0;
  const num = NUMERO_ESCRITO.exec(t);
  const resto = num ? t.slice(num[0].length) : t;
  const k = chave(resto);
  if (NOMES_DE_SECAO.test(k) || tituloSemNumero(resto)) return num ? Math.min(4, num[0].trim().replace(/[.)\-–—\s]+$/, "").split(".").length) : 1;
  const letras = resto.replace(/[^\p{L}]/gu, "");
  const maiusculas = letras.length > 3 && letras === letras.toUpperCase();
  const negrito = (n.content ?? []).filter((c) => (c.text ?? "").trim()).every((c) => c.marks?.some((m) => m.type === "bold"));
  if (/[.!?]$/.test(resto) || palavras(resto) > 16) return 0;
  // "2.1 Um tema" só é título com número composto, negrito ou maiúsculas ("3 maçãs" é texto).
  if (num) { const nivel = num[0].trim().replace(/[.)\-–—\s]+$/, "").split(".").length; return nivel > 1 || negrito || maiusculas ? Math.min(4, nivel) : 0; }
  return negrito ? (maiusculas ? 1 : 2) : maiusculas && palavras(resto) <= 12 ? 1 : 0;
}

/** Um parágrafo que é todo uma citação entre aspas, comprido o bastante para ser recuado. */
function citacaoLonga(n: JSONContent, regras: Regras): JSONContent | null {
  if (n.type !== "paragraph" || n.attrs?.estilo) return null;
  const t = textoDe(n).trim();
  const m = /^[“"]([^“”"]+)[”"]\s*(\([^)]*\))?\s*\.?$/.exec(t);
  // Três linhas de texto com letra 12 dão perto de 40 palavras.
  if (!m || palavras(m[1]) < (regras.citacaoLonga.minimoPalavras || regras.citacaoLonga.minimoLinhas * 13 + 1)) return null;
  const inicio = textoDe(n).search(/[“"]/) + 1;
  const sem = tirarDoComeco(n, inicio);
  let tirou = false;
  const content = [...(sem.content ?? [])].reverse().map((c) => {
    if (tirou || c.type !== "text") return c;
    const i = Math.max(c.text!.lastIndexOf("”"), c.text!.lastIndexOf('"'));
    if (i < 0) return c;
    tirou = true;
    return { ...c, text: c.text!.slice(0, i) + c.text!.slice(i + 1) };
  }).reverse().filter((c) => c.type !== "text" || c.text);
  return { type: "blockquote", content: [{ type: "paragraph", content }] };
}

const autoresDe = (t: DadosTrabalho) => t.autores.split(/\n|;/).map((x) => x.trim()).filter(Boolean);

/** "da Universidade X", "do Instituto Y", "da instituição IFCE" (sigla: não dá para saber). */
function comArtigo(nome: string, de: "d" | "a"): string {
  const k = semAcento(nome.trim().split(/\s+/)[0]);
  const f = /^(universidade|faculdades?|escola|fundacao|academia|associacao|pontificia|unidade)$/.test(k), m = /^(instituto|centro|colegio|departamento|programa|conservatorio|nucleo)$/.test(k);
  if (de === "d") return `${f ? "da" : m ? "do" : "da instituição"} ${nome}`;
  return `${f ? "à" : m ? "ao" : "à instituição"} ${nome}`;
}
/** A frase da folha de rosto, se a pessoa não escreveu a dela. */
export function naturezaPadrao(t: DadosTrabalho): string {
  const onde = [t.disciplina && `à disciplina ${t.disciplina}`, t.curso && `${t.disciplina ? "do" : "ao"} curso de ${t.curso.replace(/^curso (de|em)\s+/i, "")}`, t.instituicao && comArtigo(t.instituicao, t.disciplina || t.curso ? "d" : "a")].filter(Boolean).join(" ");
  return onde ? `Trabalho apresentado ${onde}, como requisito parcial para aprovação.` : "Trabalho apresentado como requisito parcial para aprovação.";
}

/** A capa e a folha de rosto (ABNT) ou a página de título (APA). */
export function folhasDeCapa(id: IdNorma, t: DadosTrabalho): JSONContent[] {
  const autores = autoresDe(t);
  const M = (s: string) => s.toUpperCase();
  if (id === "apa") {
    return [{
      type: "folhaInteira", attrs: { papel: "rosto-apa" },
      content: [
        par(""), par(""), par(""),
        par([t.titulo, t.subtitulo].filter(Boolean).join(": ") || "Título do trabalho", {}, true), par(""),
        par(autores.join(", ") || "Nome do autor"),
        par([t.curso, t.instituicao].filter(Boolean).join(", ") || "Instituição"),
        ...(t.disciplina ? [par(t.disciplina)] : []), ...(t.orientador ? [par(t.orientador)] : []), par(t.ano || "Ano"),
      ],
    }];
  }
  const titulo: JSONContent = {
    type: "paragraph", attrs: { empurra: true },
    content: [{ type: "text", text: M(t.titulo || "Título do trabalho") + (t.subtitulo ? ":" : ""), marks: [{ type: "bold" }] }, ...(t.subtitulo ? [{ type: "text", text: ` ${t.subtitulo}` }] : [])],
  };
  const nomes = (autores.length ? autores : ["Nome do autor"]).map((a, i) => par(M(a), i ? {} : { empurra: true }));
  const pe = [par(t.cidade || "Cidade", { empurra: true }), par(t.ano || "Ano")];
  return [
    { type: "folhaInteira", attrs: { papel: "capa" }, content: [...[t.instituicao, t.curso].filter(Boolean).map((x) => par(M(x))), ...(t.instituicao || t.curso ? [] : [par("INSTITUIÇÃO")]), ...nomes, titulo, ...pe] },
    {
      type: "folhaInteira", attrs: { papel: "rosto" },
      content: [
        ...(autores.length ? autores : ["Nome do autor"]).map((a) => par(M(a))), titulo,
        par(t.natureza.trim() || naturezaPadrao(t), { estilo: "natureza", empurra: true }),
        ...(t.orientador ? [par(""), par(/orientador/i.test(t.orientador) ? t.orientador : `Orientação: ${t.orientador}`, { estilo: "natureza" })] : []),
        ...pe,
      ],
    },
  ];
}

/** Junta os itens de uma lista (as referências às vezes vêm em tópicos). */
const itensDaLista = (n: JSONContent): JSONContent[] => (n.content ?? []).flatMap((li) => (li.content ?? []).flatMap((c) => (c.type === "paragraph" ? [c] : c.content ? itensDaLista(c) : [])));

export function formatarNaNorma(doc: JSONContent, id: IdNorma, regras: Regras, op: OpcoesFormatar): { doc: JSONContent; resumo: ResumoFormatar } {
  const r: ResumoFormatar = { titulos: 0, numeros: 0, citacoes: 0, referencias: 0, legendas: 0, soltas: 0, linhasEmBranco: 0 };
  let blocos = (doc.content ?? []).filter((n) => n.type !== "folhaInteira" && n.type !== "sumario").map((n) => limpar(n, r));
  // Linhas em branco repetidas (o espaço é da norma) saem; as que sobram no meio também.
  const antes = blocos.length;
  blocos = blocos.filter((n) => !vazio(n));
  r.linhasEmBranco = antes - blocos.length;

  // Um sumário digitado à mão ("Introdução ....... 3") dá lugar ao automático.
  const iSum = blocos.findIndex((n) => (n.type === "heading" || pareceTitulo(n) === 1) && chave(textoDe(n)) === "sumario");
  if (iSum >= 0) {
    let j = iSum + 1;
    while (j < blocos.length && blocos[j].type === "paragraph" && /[.\s…_]{2,}\d{1,4}\s*$|\t\d{1,4}\s*$/.test(textoDe(blocos[j]))) j++;
    if (j > iSum + 1 || blocos[j]?.type === "heading") blocos.splice(iSum, j - iSum);
  }

  // Títulos.
  blocos = blocos.map((n) => {
    if (n.type === "heading" && n.attrs?.estilo === "titulo") return semMarca(n, "bold");
    let nivel = n.type === "heading" ? Math.min(4, Number(n.attrs?.level) || 1) : 0;
    if (!nivel) { nivel = pareceTitulo(n); if (nivel) r.titulos++; }
    if (!nivel) return n;
    let h: JSONContent = semMarca({ type: "heading", attrs: { level: nivel, ...(n.attrs?.quebraAntes ? { quebraAntes: true } : {}) }, content: n.content }, "bold");
    const num = NUMERO_ESCRITO.exec(textoDe(h));
    if (num) { h = tirarDoComeco(h, num[0].length); r.numeros++; }
    // Resumo, Referências e companhia são sempre do primeiro nível.
    if (tituloSemNumero(textoDe(h))) h.attrs = { ...h.attrs, level: 1 };
    return h;
  });

  // Referências: cada uma num parágrafo próprio, em ordem alfabética.
  const iRef = blocos.findIndex((n) => n.type === "heading" && /^(referencias( bibliograficas)?|bibliografia|references)$/.test(chave(textoDe(n))));
  if (iRef >= 0) {
    let j = iRef + 1;
    while (j < blocos.length && blocos[j].type !== "heading") j++;
    const refs = blocos.slice(iRef + 1, j).flatMap((n) => (n.type === "bulletList" || n.type === "orderedList" ? itensDaLista(n) : [n]));
    const soltos = refs.filter((n) => n.type !== "paragraph");
    const lista = refs.filter((n) => n.type === "paragraph" && textoDe(n).trim()).map((n) => ({ ...n, attrs: { estilo: "referencia" } }));
    lista.sort((a, b) => semAcento(textoDe(a)).localeCompare(semAcento(textoDe(b)), "pt-BR"));
    r.referencias = lista.length;
    blocos.splice(iRef, j - iRef, { type: "heading", attrs: { level: 1, ...(regras.tituloNovaPagina ? {} : { quebraAntes: true }) }, content: [{ type: "text", text: regras.referencias.titulo }] }, ...lista, ...soltos);
  }

  // Citações longas, legendas e o parágrafo do resumo.
  let secao = "";
  blocos = blocos.map((n) => {
    if (n.type === "heading") { secao = chave(textoDe(n)); return n; }
    if (n.type !== "paragraph" || n.attrs?.estilo === "referencia") return n;
    const t = textoDe(n).trim();
    if (LEGENDA.test(t) && palavras(t) < 40 && !/^(figura|tabela|quadro|gr[áa]fico|imagem|foto\w*|mapa|esquema|fluxograma)\s+\d+\s+(mostra|apresenta|traz|indica|resume|ilustra)/i.test(t) || FONTE.test(t)) { if (n.attrs?.estilo !== "legenda") r.legendas++; return { ...n, attrs: { estilo: "legenda" } }; }
    if (/^(resumo|abstract|resumen)$/.test(secao)) return { ...n, attrs: { ...n.attrs, estilo: "resumo" } };
    const c = citacaoLonga(n, regras);
    if (c) { r.citacoes++; return c; }
    return n;
  });

  // O título do documento: vai para a capa; sem capa, fica no alto, no centro.
  const iTit = blocos.findIndex((n) => n.type === "heading" && n.attrs?.estilo === "titulo");
  if (op.capa && iTit >= 0) blocos.splice(iTit, 1);
  // APA: o título se repete no começo do texto, depois do resumo (que tem página própria).
  if (op.capa && id === "apa") {
    const i = blocos.findIndex((n) => n.type === "heading" && tituloAntesDoTexto(textoDe(n))) < 0 ? 0 : blocos.findIndex((n) => n.type === "heading" && !tituloAntesDoTexto(textoDe(n)));
    if (i >= 0) blocos.splice(i, 0, { type: "heading", attrs: { level: 1, estilo: "titulo", ...(i ? { quebraAntes: true } : {}) }, content: [{ type: "text", text: [op.trabalho.titulo, op.trabalho.subtitulo].filter(Boolean).join(": ") || "Título do trabalho" }] });
  }

  // Sumário: depois do que vem antes do texto (resumo, listas) e antes da introdução.
  if (op.sumario && blocos.some((n) => n.type === "heading" && n.attrs?.estilo !== "titulo")) {
    const i = blocos.findIndex((n) => n.type === "heading" && Number(n.attrs?.level) === 1 && !tituloAntesDoTexto(textoDe(n)) && (id === "apa" || n.attrs?.estilo !== "titulo"));
    blocos.splice(i < 0 ? 0 : i, 0, { type: "sumario", attrs: { itens: [] } });
  }
  if (op.capa) blocos.unshift(...folhasDeCapa(id, op.trabalho));
  if (!blocos.length || ["folhaInteira", "sumario"].includes(blocos[blocos.length - 1].type ?? "")) blocos.push({ type: "paragraph" });
  return { doc: { type: "doc", content: blocos }, resumo: r };
}

/** O título que já está escrito no documento (para começar a capa preenchida). */
export function tituloDoDocumento(doc: JSONContent): string {
  const t = (doc.content ?? []).find((n) => n.type === "heading" && n.attrs?.estilo === "titulo");
  return t ? textoDe(t).trim() : "";
}
