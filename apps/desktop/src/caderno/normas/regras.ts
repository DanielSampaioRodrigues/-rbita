// As regras de formatação da ABNT e da APA, guardadas como dados (margens, tamanhos,
// espaços), e não espalhadas no código. Assim, quando a norma muda, chega um arquivo de
// regras novo: o app mostra o que mudou e só aplica se a pessoa quiser. Cada documento
// leva a cópia das regras com que foi formatado, para nunca mudar de cara sozinho.
//
// O arquivo só tem números e nomes curtos, e tudo é conferido na leitura (`lerNormas`):
// valor fora do razoável é recusado e fica a regra que já estava no app.
import base from "./regras.json";
import type { ConjuntoEstilo, ConfigDocumento, Margens } from "../editor/estilos";

export type IdNorma = "abnt" | "apa";
export const NORMAS: IdNorma[] = ["abnt", "apa"];
export const eNorma = (c: ConjuntoEstilo | string): c is IdNorma => c === "abnt" || c === "apa";

export interface EstiloTitulo { tamanho: number; negrito: boolean; italico: boolean; maiusculas: boolean; alinhamento: "left" | "center"; recuo: number; antes: number; depois: number }
export interface Regras {
  nome: string;
  /** As normas de onde vêm os números. */
  base: string[];
  /** Mês em que estas regras foram conferidas (AAAA-MM). */
  versao: string;
  tamanhoPagina: ConfigDocumento["tamanho"];
  margens: Margens;
  /** Tamanhos em pt; recuos em cm; espaços em pt; entrelinha em linhas. */
  texto: { fonte: "serifa" | "semSerifa"; tamanho: number; entrelinha: number; recuo: number; depois: number; alinhamento: "left" | "justify" };
  titulos: EstiloTitulo[];
  numerarTitulos: boolean;
  tituloNovaPagina: boolean;
  semNumeroNoCentro: boolean;
  citacaoLonga: { recuo: number; tamanho: number; entrelinha: number; antes: number; depois: number; minimoPalavras: number; minimoLinhas: number };
  legenda: { tamanho: number; entrelinha: number; alinhamento: "left" | "center"; italico: boolean; negrito: boolean };
  referencias: { titulo: string; entrelinha: number; depois: number; recuoFrances: number; alinhamento: "left" | "justify" };
  numeroDaPagina: { onde: ConfigDocumento["numero"]; desde: "primeira" | "texto" };
  resumo: { minimo: number; maximo: number };
  sumario: boolean;
}
export interface PacoteNormas { versao: string; normas: Record<IdNorma, Regras> }

type Solto = Record<string, unknown>;
class RegraInvalida extends Error {}

/** Lê uma regra vinda de fora (arquivo novo ou documento guardado). `null` se algo não faz sentido. */
export function lerRegras(bruto: unknown, versaoPadrao = ""): Regras | null {
  const obj = (v: unknown): Solto => { if (!v || typeof v !== "object" || Array.isArray(v)) throw new RegraInvalida(); return v as Solto; };
  const num = (v: unknown, min: number, max: number) => { if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new RegraInvalida(); return v; };
  const sim = (v: unknown) => { if (typeof v !== "boolean") throw new RegraInvalida(); return v; };
  const um = <T extends string>(v: unknown, ops: readonly T[]) => { if (!ops.includes(v as T)) throw new RegraInvalida(); return v as T; };
  const texto = (v: unknown, max: number) => { if (typeof v !== "string" || !v.trim() || v.length > max || /[<>]/.test(v)) throw new RegraInvalida(); return v.trim(); };
  try {
    const r = obj(bruto), m = obj(r.margens), t = obj(r.texto), c = obj(r.citacaoLonga), l = obj(r.legenda), f = obj(r.referencias), n = obj(r.numeroDaPagina), s = obj(r.resumo);
    const margem = (v: unknown) => num(v, 0.5, 8);
    const versao = texto(r.versao ?? versaoPadrao, 10);
    if (!/^\d{4}-\d{2}$/.test(versao)) return null;
    if (!Array.isArray(r.base) || !Array.isArray(r.titulos) || r.titulos.length !== 4) return null;
    return {
      nome: texto(r.nome, 20), base: r.base.slice(0, 10).map((x) => texto(x, 160)), versao,
      tamanhoPagina: um(r.tamanhoPagina, ["a4", "a5", "carta"] as const),
      margens: { topo: margem(m.topo), baixo: margem(m.baixo), esquerda: margem(m.esquerda), direita: margem(m.direita) },
      texto: { fonte: um(t.fonte, ["serifa", "semSerifa"] as const), tamanho: num(t.tamanho, 8, 24), entrelinha: num(t.entrelinha, 1, 3), recuo: num(t.recuo, 0, 5), depois: num(t.depois, 0, 48), alinhamento: um(t.alinhamento, ["left", "justify"] as const) },
      titulos: r.titulos.map((x) => { const e = obj(x); return { tamanho: num(e.tamanho, 8, 36), negrito: sim(e.negrito), italico: sim(e.italico), maiusculas: sim(e.maiusculas), alinhamento: um(e.alinhamento, ["left", "center"] as const), recuo: num(e.recuo, 0, 5), antes: num(e.antes, 0, 72), depois: num(e.depois, 0, 72) }; }),
      numerarTitulos: sim(r.numerarTitulos), tituloNovaPagina: sim(r.tituloNovaPagina), semNumeroNoCentro: sim(r.semNumeroNoCentro),
      citacaoLonga: { recuo: num(c.recuo, 0, 8), tamanho: num(c.tamanho, 7, 24), entrelinha: num(c.entrelinha, 1, 3), antes: num(c.antes, 0, 48), depois: num(c.depois, 0, 48), minimoPalavras: num(c.minimoPalavras, 0, 500), minimoLinhas: num(c.minimoLinhas, 0, 50) },
      legenda: { tamanho: num(l.tamanho, 7, 24), entrelinha: num(l.entrelinha, 1, 3), alinhamento: um(l.alinhamento, ["left", "center"] as const), italico: sim(l.italico), negrito: sim(l.negrito) },
      referencias: { titulo: texto(f.titulo, 60), entrelinha: num(f.entrelinha, 1, 3), depois: num(f.depois, 0, 48), recuoFrances: num(f.recuoFrances, 0, 5), alinhamento: um(f.alinhamento, ["left", "justify"] as const) },
      numeroDaPagina: { onde: um(n.onde, ["nenhum", "baixo-direita", "baixo-centro", "cima-direita"] as const), desde: um(n.desde, ["primeira", "texto"] as const) },
      resumo: { minimo: num(s.minimo, 0, 2000), maximo: num(s.maximo, 0, 5000) },
      sumario: sim(r.sumario),
    };
  } catch (e) {
    if (e instanceof RegraInvalida) return null;
    throw e;
  }
}

/** Lê o arquivo de normas inteiro. `null` se qualquer uma das duas estiver errada. */
export function lerNormas(bruto: unknown): PacoteNormas | null {
  const b = bruto as { versao?: unknown; normas?: Record<string, unknown> } | null;
  if (!b || typeof b.versao !== "string" || !b.normas) return null;
  const abnt = lerRegras(b.normas.abnt, b.versao), apa = lerRegras(b.normas.apa, b.versao);
  return abnt && apa ? { versao: b.versao, normas: { abnt, apa } } : null;
}

/** As regras que vêm dentro do app. */
export const NORMAS_DO_APP = lerNormas(base) as PacoteNormas;

const FONTES = { serifa: '"Times New Roman", Times, Tinos, serif', semSerifa: "Arial, Helvetica, Arimo, sans-serif" };

/** As variáveis CSS da norma (aplicadas na raiz do documento). `fonte`: a que a pessoa
 *  escolheu (a ABNT aceita Times ou Arial). */
export function varsDasRegras(r: Regras, fonte: Regras["texto"]["fonte"] = r.texto.fonte): Record<string, string> {
  const f = FONTES[fonte] ?? FONTES.serifa;
  const v: Record<string, string> = {
    "--doc-fonte": f, "--doc-fonte-titulos": f,
    "--doc-tamanho": `${r.texto.tamanho}pt`, "--doc-entrelinha": String(r.texto.entrelinha), "--doc-recuo": `${r.texto.recuo}cm`,
    "--doc-espaco-depois": `${r.texto.depois}pt`, "--doc-alinhamento": r.texto.alinhamento, "--doc-titulos-caixa": "none", "--doc-titulos-entrelinha": String(r.texto.entrelinha),
    "--doc-sem-numero": r.semNumeroNoCentro ? "center" : "left",
    "--doc-cit-recuo": `${r.citacaoLonga.recuo}cm`, "--doc-cit-tam": `${r.citacaoLonga.tamanho}pt`, "--doc-cit-entrelinha": String(r.citacaoLonga.entrelinha),
    "--doc-cit-antes": `${r.citacaoLonga.antes}pt`, "--doc-cit-depois": `${r.citacaoLonga.depois}pt`, "--doc-cit-cor": "currentcolor",
    "--doc-leg-antes": "12pt", "--doc-leg-tam": `${r.legenda.tamanho}pt`, "--doc-leg-entrelinha": String(r.legenda.entrelinha), "--doc-leg-alin": r.legenda.alinhamento,
    "--doc-leg-estilo": r.legenda.italico ? "italic" : "normal", "--doc-leg-peso": r.legenda.negrito ? "700" : "400", "--doc-leg-cor": "currentcolor",
    "--doc-ref-entrelinha": String(r.referencias.entrelinha), "--doc-ref-depois": `${r.referencias.depois}pt`, "--doc-ref-recuo": `${r.referencias.recuoFrances}cm`, "--doc-ref-alin": r.referencias.alinhamento,
    "--doc-cor": "#000", "--doc-titulo-tam": `${r.titulos[0].tamanho}pt`, "--doc-sum-recuo": r.numerarTitulos ? "0" : "1.2em",
  };
  r.titulos.forEach((t, i) => {
    const p = `--doc-h${i + 1}`;
    v[`${p}-tam`] = `${t.tamanho}pt`;
    v[`${p}-peso`] = t.negrito ? "700" : "400";
    v[`${p}-estilo`] = t.italico ? "italic" : "normal";
    v[`${p}-caixa`] = t.maiusculas ? "uppercase" : "none";
    v[`${p}-alin`] = t.alinhamento;
    v[`${p}-recuo`] = `${t.recuo}cm`;
    v[`${p}-antes`] = `${t.antes}pt`;
    v[`${p}-depois`] = `${t.depois}pt`;
  });
  return v;
}

/** O que uma norma muda na página do documento. */
export function configDaNorma(id: IdNorma, r: Regras, atual: ConfigDocumento, fonte?: Regras["texto"]["fonte"]): ConfigDocumento {
  return { ...atual, conjunto: id, regras: r, fonteNorma: fonte ?? atual.fonteNorma ?? r.texto.fonte, tamanho: r.tamanhoPagina, margens: r.margens, numero: r.numeroDaPagina.onde, numeroDesde: r.numeroDaPagina.desde };
}

// ---------- O que mudou de uma versão para outra ----------

const n = (v: number) => String(v).replace(".", ",");
const simNao = (v: boolean) => (v ? "sim" : "não");
const NOME_NUMERO: Record<ConfigDocumento["numero"], string> = { nenhum: "sem número", "baixo-direita": "embaixo, à direita", "baixo-centro": "embaixo, no centro", "cima-direita": "em cima, à direita" };
const ALIN = { left: "à esquerda", center: "no centro", justify: "justificado" };

/** As regras em frases curtas: nome → valor. Serve para mostrar e para comparar. */
export function regrasEmFrases(r: Regras): [string, string][] {
  const linhas: [string, string][] = [
    ["Margens", `${n(r.margens.topo)} cm em cima, ${n(r.margens.baixo)} embaixo, ${n(r.margens.esquerda)} à esquerda e ${n(r.margens.direita)} à direita`],
    ["Letra do texto", `tamanho ${n(r.texto.tamanho)}, entrelinha ${n(r.texto.entrelinha)}`],
    ["Parágrafo", `${ALIN[r.texto.alinhamento]}, com a primeira linha a ${n(r.texto.recuo)} cm`],
  ];
  r.titulos.forEach((t, i) => linhas.push([`Título de nível ${i + 1}`, [`tamanho ${n(t.tamanho)}`, t.negrito && "negrito", t.italico && "itálico", t.maiusculas && "maiúsculas", ALIN[t.alinhamento]].filter(Boolean).join(", ")]));
  linhas.push(
    ["Títulos numerados", simNao(r.numerarTitulos)],
    ["Seção principal em página nova", simNao(r.tituloNovaPagina)],
    ["Citação longa", `${r.citacaoLonga.minimoLinhas ? `mais de ${r.citacaoLonga.minimoLinhas} linhas` : `${r.citacaoLonga.minimoPalavras} palavras ou mais`}: recuo de ${n(r.citacaoLonga.recuo)} cm, tamanho ${n(r.citacaoLonga.tamanho)}, entrelinha ${n(r.citacaoLonga.entrelinha)}`],
    ["Legendas", `tamanho ${n(r.legenda.tamanho)}, entrelinha ${n(r.legenda.entrelinha)}, ${ALIN[r.legenda.alinhamento]}`],
    ["Referências", `entrelinha ${n(r.referencias.entrelinha)}${r.referencias.recuoFrances ? `, segunda linha recuada ${n(r.referencias.recuoFrances)} cm` : ""}`],
    ["Número da página", `${NOME_NUMERO[r.numeroDaPagina.onde]}${r.numeroDaPagina.desde === "texto" ? ", a partir da introdução" : ", desde a primeira página"}`],
    ["Resumo", r.resumo.minimo ? `de ${r.resumo.minimo} a ${r.resumo.maximo} palavras` : `até ${r.resumo.maximo} palavras`],
    ["Baseado em", r.base.join("; ")],
  );
  return linhas;
}
export interface Mudanca { nome: string; antes: string; depois: string }
export function oQueMudou(antes: Regras, depois: Regras): Mudanca[] {
  const a = new Map(regrasEmFrases(antes));
  return regrasEmFrases(depois).filter(([k, v]) => a.get(k) !== v).map(([nome, v]) => ({ nome, antes: a.get(nome) ?? "", depois: v }));
}
