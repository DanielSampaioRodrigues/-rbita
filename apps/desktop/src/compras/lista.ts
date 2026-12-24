// A lista de compras: cada produto é uma ficha. "Já peguei" e "Limpar" não apagam nada: o
// produto vai para "O de sempre", para voltar à lista com um toque.
import { api, type Ficha } from "../api";
import { maiuscula, novaFicha, semAcento } from "../fichas";

export type EstadoCompra = "pegar" | "peguei" | "guardada";
export interface DadosCompra {
  /** Onde se compra: Mercado, Farmácia, Pets ou um nome que a pessoa deu. */
  secao: string;
  /** Quantas vezes já foi comprado (ordena "O de sempre"). */
  vezes: number;
  /** Quando entrou na lista desta vez (mantém a ordem da lista). */
  entrou: number;
}
export type Compra = Ficha<DadosCompra>;

export const SECOES_DE_COMPRA = ["Mercado", "Farmácia", "Pets"] as const;
/** Quantos produtos aparecem em "O de sempre". */
export const MAXIMO_DE_SEMPRE = 12;

const PETS = /(^|\s)(racao|sache|petisco|areia|coleira|antipulgas|vermifugo|osso|tapete higienico)/;
const FARMACIA = /(^|\s)(remedio|protetor solar|dipirona|paracetamol|ibuprofeno|vitamina|curativo|band-?aid|algodao|soro|termometro|pomada|colirio|antialergico|melatonina|fio dental|absorvente|preservativo|gaze|alcool em gel)/;

/** Onde provavelmente se compra. Quem já comprou antes manda mais que o palpite. */
export function secaoDe(nome: string, conhecidas: Compra[] = []): string {
  const q = semAcento(nome);
  const antes = conhecidas.find((c) => semAcento(c.titulo) === q);
  if (antes) return antes.dados.secao;
  return PETS.test(q) ? "Pets" : FARMACIA.test(q) ? "Farmácia" : "Mercado";
}

/** "comprar leite, pão e 2 cafés" → ["Leite", "Pão", "2 cafés"]. */
export function separar(texto: string): string[] {
  const vistos = new Set<string>();
  return texto
    .replace(/^\s*(preciso\s+)?(comprar|compra)\s+/i, "")
    .split(/[,;\n]+|\s+e\s+/i)
    .map((x) => maiuscula(x.replace(/[.\s]+$/, "").trim()))
    .filter((x) => x && !vistos.has(semAcento(x)) && vistos.add(semAcento(x)));
}

/** As seções da lista, na ordem: as de fábrica e depois as que a pessoa criou. */
export function secoesDe(compras: Compra[]): string[] {
  const todas = new Set(compras.map((c) => c.dados.secao));
  const fixas = SECOES_DE_COMPRA.filter((s) => todas.has(s));
  const dela = [...todas].filter((s) => !(SECOES_DE_COMPRA as readonly string[]).includes(s)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...fixas, ...dela];
}

export const naLista = (compras: Compra[]) => compras.filter((c) => c.estado === "pegar").sort((a, b) => a.dados.entrou - b.dados.entrou);
export const jaPegas = (compras: Compra[]) => compras.filter((c) => c.estado === "peguei").sort((a, b) => a.dados.entrou - b.dados.entrou);
export const deSempre = (compras: Compra[]) =>
  compras.filter((c) => c.estado === "guardada").sort((a, b) => b.dados.vezes - a.dados.vezes || b.alteradoEm - a.alteradoEm).slice(0, MAXIMO_DE_SEMPRE);

/** A lista em texto, por lugar, para mandar a alguém. */
export function listaEmTexto(compras: Compra[]): string {
  const lista = naLista(compras);
  return secoesDe(lista)
    .map((s) => [`${s}:`, ...lista.filter((c) => c.dados.secao === s).map((c) => `- ${c.titulo}${c.notas ? ` (${c.notas})` : ""}`)].join("\n"))
    .join("\n\n");
}

/** Põe na lista o que está escrito. Devolve os nomes que entraram e os que já estavam. */
export async function porNaLista(texto: string): Promise<{ postos: string[]; jaEstavam: string[] }> {
  const compras = await api.listarFichas<DadosCompra>("compra");
  const postos: string[] = [], jaEstavam: string[] = [];
  // Sempre depois do último que entrou, mesmo se for no mesmo instante.
  let entrou = Math.max(Date.now(), ...compras.map((c) => c.dados.entrou + 1));
  for (const nome of separar(texto)) {
    const antes = compras.find((c) => semAcento(c.titulo) === semAcento(nome));
    if (antes?.estado === "pegar") { jaEstavam.push(antes.titulo); continue; }
    await api.salvarFicha(antes
      ? { ...antes, estado: "pegar", dados: { ...antes.dados, entrou: entrou++ } }
      : novaFicha<DadosCompra>("compra", nome, { secao: secaoDe(nome, compras), vezes: 0, entrou: entrou++ }, { estado: "pegar" }));
    postos.push(antes?.titulo ?? nome);
  }
  return { postos, jaEstavam };
}

/** "Limpar": tira da vista o que já foi pego e conta mais uma compra de cada. */
export async function limparPegas(compras: Compra[]): Promise<void> {
  for (const c of jaPegas(compras)) await api.salvarFicha({ ...c, estado: "guardada", dados: { ...c.dados, vezes: c.dados.vezes + 1 } });
}
