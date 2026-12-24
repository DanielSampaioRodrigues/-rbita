// Monta o "resumo para a consulta" em Markdown, a partir dos remédios e dos
// registros de saúde. Função pura (sem rede, sem relógio): o momento de corte
// e o formatador de data/hora entram de fora, para dar para testar.

import type { Remedio, RegistroSaude } from "../api";
import { contarGatilhos } from "./gatilhos";

const TIPOS = ["sono", "sintoma", "sobrecarga"] as const;
const TIPOS_BONS = ["coisa_boa", "potencialidade", "regulacao"] as const;
type Tipo = (typeof TIPOS)[number] | (typeof TIPOS_BONS)[number];

const NOME_TIPO: Record<Tipo, string> = {
  sono: "Sono",
  sintoma: "Sintoma",
  sobrecarga: "Sobrecarga sensorial",
  coisa_boa: "Coisa boa",
  potencialidade: "Potencialidade",
  regulacao: "Regulação",
};

export interface DadosResumo {
  remedios: Remedio[];
  registros: RegistroSaude[];
  /** Quantos dias o resumo cobre (aparece no cabeçalho). */
  periodoDias: number;
  /** Data do fim do período, "AAAA-MM-DD". */
  ate: string;
  /** Como mostrar o momento de cada registro (injetado para testar). */
  formatarMomento: (ms: number) => string;
  /** Perguntas em aberto para os profissionais (da seção Cuidado). Opcional. */
  perguntas?: { profissional: string; texto: string }[];
  /** Linhas prontas sobre os exames e sobre o ciclo (montadas pela tela). Opcionais. */
  exames?: string[];
  ciclo?: string[];
  /** O que mostrar. Sem isto, mostra remédios, registros e perguntas. */
  partes?: ParteDoResumo[];
}

const emBr = (iso: string) => iso.split("-").reverse().join("/");

/** As partes da folha, na ordem das escolhas. Na folha, as perguntas vêm primeiro: a consulta é curta. */
export const PARTES_DO_RESUMO = ["sentindo", "remedios", "exames", "ciclo", "perguntas"] as const;
export type ParteDoResumo = (typeof PARTES_DO_RESUMO)[number];

export function montarResumo(d: DadosResumo): string {
  const mostrar = new Set(d.partes ?? (["sentindo", "remedios", "perguntas"] as ParteDoResumo[]));
  const linhas = ["# Para a consulta", mostrar.has("sentindo") ? `Período: últimos ${d.periodoDias} dias, até ${emBr(d.ate)}.` : `Em ${emBr(d.ate)}.`, ""];
  if (mostrar.has("perguntas")) linhas.push(...partePerguntas(d.perguntas), "");
  if (mostrar.has("remedios")) linhas.push(...parteRemedios(d.remedios));
  if (mostrar.has("sentindo")) linhas.push(...parteSentindo(d.registros, d.formatarMomento));
  if (mostrar.has("exames")) linhas.push("## Exames e vacinas", ...(d.exames?.length ? d.exames.map((x) => `- ${x}`) : ["Nenhum exame anotado."]), "");
  if (mostrar.has("ciclo")) linhas.push("## Ciclo menstrual", ...(d.ciclo?.length ? d.ciclo.map((x) => `- ${x}`) : ["Nada marcado."]), "");
  return linhas.join("\n").trim() + "\n";
}

function parteRemedios(remedios: Remedio[]): string[] {
  const linhas = ["## Remédios em uso"];
  const ativos = remedios.filter((r) => r.estado === "ativo");
  if (ativos.length === 0) {
    linhas.push("Nenhum remédio em uso.");
  } else {
    for (const r of ativos) {
      const partes = [r.dose, r.horarios.length ? `às ${r.horarios.join(", ")}` : null].filter(Boolean);
      let linha = `- **${r.nome}**`;
      if (partes.length) linha += ` — ${partes.join(", ")}`;
      if (r.estoque !== null) linha += `. Estoque: ${r.estoque}`;
      if (r.receita) linha += `. Receita até ${emBr(r.receita)}`;
      linhas.push(`${linha}.`);
    }
  }
  linhas.push("");
  return linhas;
}

/** Como a pessoa vem se sentindo: contagens e médias por tipo e a lista dos registros. */
function parteSentindo(registros: RegistroSaude[], formatarMomento: (ms: number) => string): string[] {
  const linhas = ["## Como venho me sentindo"];
  const linhaTipo = (tipo: Tipo) => {
    const doTipo = registros.filter((r) => r.tipo === tipo);
    if (doTipo.length === 0) return;
    const comNivel = doTipo.filter((r) => r.intensidade != null) as (RegistroSaude & { intensidade: number })[];
    const media = comNivel.length ? comNivel.reduce((s, r) => s + r.intensidade, 0) / comNivel.length : null;
    const n = doTipo.length;
    let linha = `- **${NOME_TIPO[tipo]}**: ${n} ${n === 1 ? "registro" : "registros"}`;
    if (media != null) linha += ` (média ${media.toFixed(1).replace(".", ",")} de 5)`;
    linhas.push(`${linha}.`);
  };
  for (const tipo of TIPOS) linhaTipo(tipo);
  if (registros.some((r) => (TIPOS_BONS as readonly string[]).includes(r.tipo))) {
    linhas.push("");
    linhas.push("### O que fez bem");
    for (const tipo of TIPOS_BONS) linhaTipo(tipo);
  }
  if (registros.length === 0) linhas.push("Nenhum registro no período.");
  const gatilhos = contarGatilhos(registros);
  if (gatilhos.length > 0) {
    linhas.push("");
    linhas.push(`Gatilhos de sobrecarga anotados: ${gatilhos.map((g) => (g.vezes > 1 ? `${g.gatilho} (${g.vezes}x)` : g.gatilho)).join(", ")}.`);
  }
  linhas.push("");

  // Lista dos registros, do mais novo ao mais antigo.
  if (registros.length > 0) {
    linhas.push("### Registros");
    const ordenados = [...registros].sort((a, b) => b.momento - a.momento);
    for (const r of ordenados) {
      const nivel = r.intensidade != null ? ` (${r.intensidade}/5)` : "";
      const nota = r.nota ? `: ${r.nota.trim().replace(/\s*\n\s*/g, " · ")}` : "";
      linhas.push(`- ${formatarMomento(r.momento)} — ${NOME_TIPO[r.tipo as Tipo] ?? r.tipo}${nivel}${nota}`);
    }
    linhas.push("");
  }

  return linhas;
}

/** Perguntas em aberto, da aba Consultas. */
function partePerguntas(perguntas: DadosResumo["perguntas"]): string[] {
  const linhas = ["## Perguntas para a consulta"];
  if (!perguntas || perguntas.length === 0) {
    linhas.push("Nenhuma pergunta anotada.");
  } else {
    for (const p of perguntas) linhas.push(`- ${p.texto}${p.profissional ? ` (${p.profissional})` : ""}`);
  }
  return linhas;
}
