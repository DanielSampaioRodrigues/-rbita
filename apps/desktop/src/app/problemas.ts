// As falhas do próprio programa, guardadas só enquanto o Órbita está aberto, para a pessoa poder
// contar se quiser. Nada sai do aparelho sozinho. O texto passa por uma limpeza antes: mensagens de
// erro às vezes repetem um pedaço do que a pessoa escreveu, e isso não pode ir junto.
import { MODO_WEB } from "../api";

export interface Problema { quando: number; onde: string; nome: string; mensagem: string; pilha: string[] }

const CHAVE = "orbita-problemas";
const MAXIMO = 8;
const LINHAS = 6;

let lista: Problema[] = ler();

function ler(): Problema[] {
  try { const v = JSON.parse(sessionStorage.getItem(CHAVE) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** Tira do texto do erro o que pode ser conteúdo da pessoa: o que vem entre aspas, e-mails e endereços. */
export function limparMensagem(texto: string): string {
  const umaLinha = texto.replace(/\s+/g, " ").trim();
  // Nome de peça do programa, nunca conteúdo: ajuda a achar o defeito.
  if (/^Cannot (read|set) properties of (undefined|null) \((reading|setting) '[\w$]{1,40}'\)$/.test(umaLinha)) return umaLinha;
  return umaLinha
    .replace(/["'“‘`«].*["'”’`»]/, "“…”")
    .replace(/\S+@\S+/g, "…")
    .replace(/\b(https?|blob|data|file):\S+/gi, "…")
    .slice(0, 160);
}

/** Só arquivo, linha e coluna de cada passo; o resto da linha não ajuda e pode trazer o caminho do computador. */
export function limparPilha(pilha: string | undefined): string[] {
  return (pilha ?? "").split("\n")
    .map((l) => /([\w$.<>]+)?[^\w]*(?:https?|tauri|file|webkit)[^\s)]*?\/([\w.-]+\.(?:js|ts|tsx|mjs|wasm)):(\d+)(?::(\d+))?/.exec(l.replace(/\?[^:)\s]*/g, "")))
    .filter((m) => m !== null)
    .map((m) => `${m[2]}:${m[3]}${m[4] ? `:${m[4]}` : ""}`)
    .slice(0, LINHAS);
}

export function anotarProblema(onde: string, e: unknown): void {
  const erro = e instanceof Error ? e : null;
  const novo: Problema = { quando: Date.now(), onde, nome: erro?.name ?? typeof e, mensagem: limparMensagem(erro?.message ?? String(e)), pilha: limparPilha(erro?.stack) };
  const ultimo = lista.at(-1);
  if (ultimo && ultimo.onde === novo.onde && ultimo.mensagem === novo.mensagem && ultimo.pilha[0] === novo.pilha[0]) return; // o mesmo, repetindo
  lista = [...lista, novo].slice(-MAXIMO);
  try { sessionStorage.setItem(CHAVE, JSON.stringify(lista)); } catch { /* sem espaço: fica só na memória */ }
}

export const problemas = (): readonly Problema[] => lista;

/** Anota também o que falha fora do desenho das telas (um botão, uma leitura). Chamar uma vez, ao abrir. */
export function vigiarProblemas(): void {
  window.addEventListener("error", (e) => { if (e.error) anotarProblema("fundo", e.error); });
  window.addEventListener("unhandledrejection", (e) => anotarProblema("fundo", e.reason));
}

const dois = (n: number) => String(n).padStart(2, "0");

/** O que vai junto quando a pessoa conta um problema. Ela lê tudo antes. */
export function detalhesTecnicos(): string {
  const linhas = [`Órbita ${__VERSAO__} (${MODO_WEB ? "navegador" : "Windows"})`, `Aparelho: ${navigator.userAgent}`, `Tela: ${innerWidth} x ${innerHeight}`];
  for (const p of lista) {
    const d = new Date(p.quando);
    linhas.push(`${dois(d.getHours())}:${dois(d.getMinutes())} ${p.onde}: ${p.nome}: ${p.mensagem}`, ...p.pilha.map((l) => `  ${l}`));
  }
  return linhas.join("\n");
}

/** Leva a "Contar um problema" de qualquer lugar do Órbita. */
export const CONTAR_PROBLEMA = "orbita:contar-problema";
export const irContarProblema = () => void window.dispatchEvent(new Event(CONTAR_PROBLEMA));
