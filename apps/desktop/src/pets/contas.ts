// As contas dos pets: idade, o que vem, a próxima data de quem repete e o texto do cartão.
import type { ComAgenda } from "../agenda/fichaNaAgenda";
import { chaveDia, deChave } from "../agenda/datas";
import type { Ficha } from "../api";
import { semAcento } from "../fichas";
import { textos } from "../textos/pt-BR";

const t = textos.pets;

export type Especie = "gato" | "cao" | "outro";
export const CAMPOS_DO_CARTAO = ["comida", "remedios", "vet", "gosta", "mais"] as const;
export type CampoDoCartao = (typeof CAMPOS_DO_CARTAO)[number];
export interface DadosPet {
  especie: Especie;
  /** Que bicho é, quando não é gato nem cachorro. */
  qual?: string;
  /** Dia em que nasceu ("AAAA-MM-DD") ou "". */
  nasceu?: string;
  /** Id do anexo com a foto. */
  foto?: string | null;
  cartao?: Partial<Record<CampoDoCartao, string>>;
}
export type Repete = "nao" | "diaria" | "mensal" | "trimestral" | "anual";
export interface DadosVem extends ComAgenda { repete: Repete }
/** `vezes`: os dias em que foi feito, do mais novo ao mais antigo (guarda os últimos 12). */
export interface DadosCuidado { vezes: string[] }
export type Pet = Ficha<DadosPet>;
export type Vem = Ficha<DadosVem>;
export type Cuidado = Ficha<DadosCuidado>;

/** "4 anos", "8 meses" ou "menos de 1 mês"; vazio sem a data (ou com uma data que ainda não chegou). */
export function idade(nasceu: string | undefined, hoje: string): string {
  if (!nasceu || nasceu > hoje) return "";
  const a = deChave(nasceu), b = deChave(hoje);
  const meses = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
  return meses >= 12 ? t.idade.anos(Math.floor(meses / 12)) : meses > 0 ? t.idade.meses(meses) : t.idade.dias;
}

export const bicho = (d: DadosPet) => (d.especie === "outro" ? d.qual?.trim() || "" : t.especies[d.especie]);

const MESES: Partial<Record<Repete, number>> = { mensal: 1, trimestral: 3, anual: 12 };

/** A data seguinte de algo que repete (31 de janeiro mais 1 mês é o último dia de fevereiro). null: não repete. */
export function proximaVez(data: string, repete: Repete): string | null {
  const n = MESES[repete];
  if (!n || !data) return null;
  const d = deChave(data), ultimo = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return chaveDia(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), ultimo)));
}

/** O que está marcado: o de todo dia primeiro (pela hora), depois por data. `pet` null: de todos. */
export const oQueVem = (vs: Vem[], pet: string | null) =>
  vs.filter((v) => (!pet || v.paiId === pet) && v.estado !== "feito").sort((a, b) =>
    Number(b.dados.repete === "diaria") - Number(a.dados.repete === "diaria") ||
    (a.dados.repete === "diaria" ? 0 : (a.dados.data || "9999").localeCompare(b.dados.data || "9999")) || a.dados.hora.localeCompare(b.dados.hora));

/** O que já foi, do mais novo ao mais antigo (serve de carteira de vacinação). */
export const jaForam = (vs: Vem[], pet: string) =>
  vs.filter((v) => v.paiId === pet && v.estado === "feito").sort((a, b) => b.dados.data.localeCompare(a.dados.data));

export const cuidadosDe = (cs: Cuidado[], pet: string) => cs.filter((c) => c.paiId === pet).sort((a, b) => a.criadoEm - b.criadoEm || a.titulo.localeCompare(b.titulo));

/** Ideias de cuidado que a pessoa ainda não acompanha. */
export function sugestoes(especie: Especie, tem: Cuidado[]): string[] {
  const ja = tem.map((c) => semAcento(c.titulo));
  return (t.cuidadosDe[especie] ?? []).filter((x) => !ja.includes(semAcento(x)));
}

/** Anota (ou não repete) o dia de hoje. */
export const fizEm = (vezes: string[], dia: string) => (vezes[0] === dia ? vezes : [dia, ...vezes].slice(0, 12));

/** Os remédios de todo dia, em linhas, para começar o cartão. */
export const remediosDeTodoDia = (vs: Vem[], pet: string) =>
  oQueVem(vs, pet).filter((v) => v.dados.repete === "diaria").map((v) => [v.titulo, v.dados.hora && t.as(v.dados.hora), v.notas.split("\n")[0]].filter(Boolean).join(", ")).join("\n");

/** O cartão em texto simples com marcas (ver `exportar/folha.ts`). */
export function textoDoCartao(pet: Pet, campos: Partial<Record<CampoDoCartao, string>>, hoje: string): string {
  const linhas = [`# ${pet.titulo}`];
  const quem = [bicho(pet.dados), idade(pet.dados.nasceu, hoje)].filter(Boolean).join(", ");
  if (quem) linhas.push(quem);
  for (const c of CAMPOS_DO_CARTAO) {
    const texto = campos[c]?.trim();
    // Cada linha escrita continua uma linha na folha; um "#" ou "-" da pessoa não vira título nem lista.
    if (texto) linhas.push("", `## ${t.cartao.campos[c]}`, ...texto.split("\n").map((l) => l.trim().replace(/^(#+|-)\s+/, "")).filter(Boolean));
  }
  return linhas.join("\n");
}

