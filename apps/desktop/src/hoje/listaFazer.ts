// A lista "Para fazer" do Hoje: coisas soltas, sem projeto e sem hora. Existe para poupar a
// reescrita: o que não deu hoje continua amanhã, sem marca de atraso, e o que já foi escrito
// uma vez volta com um toque. Nada some sozinho do cofre.
import { chaveDia } from "../agenda/datas";
import { api, type Ficha } from "../api";
import { novaFicha, semAcento } from "../fichas";

export type EstadoFazer = "aberta" | "feita" | "depois";
export interface DadosFazer {
  /** O lugar na lista: menor vem antes. */
  ordem: number;
  /** Quantas vezes já foi feita (ordena "Trazer de novo"; não aparece na tela). */
  vezes: number;
  /** Quando foi feita, ou 0. */
  feitaEm: number;
}
export type Fazer = Ficha<DadosFazer>;

/** O espaço entre duas coisas seguidas, para caber outra no meio sem mexer no resto. */
const PASSO = 1024;

/** O que vem na frente quando se cola uma lista de outro lugar: "- ", "• ", "2) ", "[x] ". */
const SO_MARCADOR = /^[-*•·–—▪◦☐☑✓✔\s]*$/;
const MARCADOR = /^\s*(?:(?:[-*•·–—▪◦☐☑✓✔]|\d{1,3}[.)])\s+)?(?:\[[ xX]?\]\s*)?/;

/** Uma coisa por linha, do jeito que a pessoa escreveu. Linha repetida entra uma vez só. */
export function separarLinhas(texto: string): string[] {
  const vistas = new Set<string>();
  return texto.split(/\r?\n/).map((x) => x.replace(MARCADOR, "").trim()).filter((x) => {
    const q = semAcento(x);
    return !SO_MARCADOR.test(x) && !vistas.has(q) && !!vistas.add(q);
  });
}

const porOrdem = (a: Fazer, b: Fazer) => a.dados.ordem - b.dados.ordem || a.criadoEm - b.criadoEm;

export const abertas = (l: Fazer[]) => l.filter((f) => f.estado === "aberta").sort(porOrdem);

/** O que foi feito hoje fica riscado até o dia acabar. */
export const feitasHoje = (l: Fazer[], agora: Date) => l.filter((f) => f.estado === "feita" && chaveDia(new Date(f.dados.feitaEm)) === chaveDia(agora)).sort((a, b) => a.dados.feitaEm - b.dados.feitaEm);

/** O que dá para trazer de novo: o que ficou para depois e o que já foi feito em outros dias. */
export function paraTrazer(l: Fazer[], agora: Date): { depois: Fazer[]; jaFeitas: Fazer[] } {
  const hoje = new Set(feitasHoje(l, agora));
  return {
    depois: l.filter((f) => f.estado === "depois").sort((a, b) => b.alteradoEm - a.alteradoEm),
    jaFeitas: l.filter((f) => f.estado === "feita" && !hoje.has(f)).sort((a, b) => b.dados.vezes - a.dados.vezes || b.dados.feitaEm - a.dados.feitaEm),
  };
}

export const feita = (f: Fazer, agora = Date.now()): Fazer => ({ ...f, estado: "feita", dados: { ...f.dados, vezes: f.dados.vezes + 1, feitaEm: agora } });
export const naoFeita = (f: Fazer): Fazer => ({ ...f, estado: "aberta", dados: { ...f.dados, vezes: Math.max(0, f.dados.vezes - 1), feitaEm: 0 } });

const fimDaFila = (l: Fazer[]) => Math.max(0, ...abertas(l).map((f) => f.dados.ordem)) + PASSO;

/** Volta para o fim da lista, sem apagar que já foi feita outras vezes. */
export const deVolta = (f: Fazer, l: Fazer[]): Fazer => ({ ...f, estado: "aberta", dados: { ...f.dados, ordem: fimDaFila(l), feitaEm: 0 } });

/** Muda uma coisa de lugar entre as abertas. Devolve só o que precisa ser gravado. */
export function mudarLugar(l: Fazer[], id: string, para: number): Fazer[] {
  const fila = abertas(l), de = fila.findIndex((f) => f.id === id);
  const alvo = Math.max(0, Math.min(fila.length - 1, para));
  if (de < 0 || de === alvo) return [];
  const [f] = fila.splice(de, 1);
  fila.splice(alvo, 0, f);
  const antes = fila[alvo - 1]?.dados.ordem, depois = fila[alvo + 1]?.dados.ordem;
  const ordem = antes === undefined ? depois! - PASSO : depois === undefined ? antes + PASSO : (antes + depois) / 2;
  // Sem espaço no meio (muitas trocas no mesmo ponto): numera a fila de novo.
  if (antes !== undefined && depois !== undefined && depois - antes < 0.01) return fila.map((x, i) => ({ ...x, dados: { ...x.dados, ordem: (i + 1) * PASSO } }));
  return [{ ...f, dados: { ...f.dados, ordem } }];
}

/** Escrita com pressa ("louca") não apaga o acento de quem já tinha escrito certo ("louça"). */
const acentos = (s: string) => s.normalize("NFD").length - s.normalize("NFC").length;
const melhorEscrita = (antes: string, agora: string) => (acentos(antes) > acentos(agora) ? antes : agora);

/** Põe na lista, uma coisa por linha. O que já foi escrito antes volta, em vez de virar outra igual. */
export async function porParaFazer(texto: string): Promise<{ postas: string[]; jaEstavam: string[] }> {
  const lista = await api.listarFichas<DadosFazer>("fazer");
  const postas: string[] = [], jaEstavam: string[] = [];
  let ordem = fimDaFila(lista);
  for (const escrito of separarLinhas(texto)) {
    const antes = lista.find((f) => semAcento(f.titulo) === semAcento(escrito));
    const titulo = antes ? melhorEscrita(antes.titulo, escrito) : escrito;
    if (antes?.estado === "aberta") { jaEstavam.push(antes.titulo); continue; }
    await api.salvarFicha(antes
      ? { ...antes, titulo, estado: "aberta", dados: { ...antes.dados, ordem, feitaEm: 0 } }
      : novaFicha<DadosFazer>("fazer", titulo, { ordem, vezes: 0, feitaEm: 0 }, { estado: "aberta" }));
    ordem += PASSO;
    postas.push(titulo);
  }
  return { postas, jaEstavam };
}
