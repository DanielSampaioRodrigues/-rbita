// Gravação de aula ligada à escrita: as contas (sem microfone e sem tela).
//
// O som é gravado em pedaços de poucos minutos, cada um num anexo do caderno (dentro do
// cofre, no backup e na sincronização). Assim, se algo der errado, só se perde o último
// pedaço. A lista das aulas de um caderno fica no valor `caderno.aulas.<cadernoId>`.
//
// O que a pessoa escreve durante a gravação guarda a hora em que nasceu (`em`, em ms). A
// hora é a ligação: o som daquele instante é achado pelas horas dos pedaços.

export interface PedacoAula { anexoId: string; nome: string; /** Hora em que começou (ms). */ de: number; /** Quanto dura (ms). */ dura: number; bytes: number }
export type TipoMarca = "importante" | "duvida";
export interface MarcaAula { em: number; tipo: TipoMarca }
export interface Aula { id: string; nome: string; criadaEm: number; pedacos: PedacoAula[]; marcas: MarcaAula[] }
/** Um parágrafo da aula passada para texto, com a hora em que foi dito. */
export interface FalaAula { em: number; texto: string }

export const chaveAulas = (cadernoId: string) => `caderno.aulas.${cadernoId}`;
export const chaveFalas = (aulaId: string) => `caderno.aula-texto.${aulaId}`;

/** A pessoa escreve depois de ouvir: tocar no que escreveu volta um pouco antes. */
export const VOLTA_MS = 4000;

const numero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const texto = (v: unknown): v is string => typeof v === "string";

export function lerAulas(v: unknown): Aula[] {
  if (!Array.isArray(v)) return [];
  const saida: Aula[] = [];
  for (const x of v as Partial<Aula>[]) {
    if (!x || !texto(x.id) || !x.id) continue;
    const pedacos = (Array.isArray(x.pedacos) ? x.pedacos : [])
      .filter((p) => p && texto(p.anexoId) && numero(p.de) && numero(p.dura))
      .map((p) => ({ anexoId: p.anexoId, nome: texto(p.nome) ? p.nome : "", de: p.de, dura: p.dura, bytes: numero(p.bytes) ? p.bytes : 0 }))
      .sort((a, b) => a.de - b.de);
    const marcas = (Array.isArray(x.marcas) ? x.marcas : [])
      .filter((m) => m && numero(m.em) && (m.tipo === "importante" || m.tipo === "duvida")).map((m) => ({ em: m.em, tipo: m.tipo })).sort((a, b) => a.em - b.em);
    saida.push({ id: x.id, nome: texto(x.nome) ? x.nome : "", criadaEm: numero(x.criadaEm) ? x.criadaEm : pedacos[0]?.de ?? 0, pedacos, marcas });
  }
  return saida;
}

/** A aula em texto. `prontos`: os pedaços que já passaram (dá para parar no meio e continuar). */
export interface TextoAula { prontos: string[]; falas: FalaAula[] }
export function lerTextoAula(v: unknown): TextoAula {
  const x = (v ?? {}) as Partial<TextoAula>;
  return {
    prontos: Array.isArray(x.prontos) ? x.prontos.filter(texto) : [],
    falas: Array.isArray(x.falas) ? x.falas.filter((f) => f && numero(f.em) && texto(f.texto) && f.texto.trim()).map((f) => ({ em: f.em, texto: f.texto })) : [],
  };
}
const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** A aula em texto, pronta para entrar numa página: cada parágrafo leva a hora em que foi dito. */
export const falasEmHtml = (nome: string, falas: FalaAula[]) => `<h2>${escapar(nome)}</h2>${falas.map((f) => `<p data-em="${Math.round(f.em)}">${escapar(f.texto)}</p>`).join("")}`;

export const duracao = (a: Aula) => a.pedacos.reduce((s, p) => s + p.dura, 0);
export const tamanho = (a: Aula) => a.pedacos.reduce((s, p) => s + p.bytes, 0);

/** Os pedaços, com o ponto da gravação em que cada um começa (sem contar as pausas). */
export function trechos(a: Aula): (PedacoAula & { inicio: number })[] {
  let inicio = 0;
  return a.pedacos.map((p) => { const t = { ...p, inicio }; inicio += p.dura; return t; });
}

/** O ponto da gravação que tocava na hora `em`. Numa pausa, vai para quando a gravação voltou.
 *  Fora da aula, null (com folga de alguns segundos no fim: a última frase escrita). */
export function posDe(a: Aula, em: number): number | null {
  const ts = trechos(a), ult = ts[ts.length - 1];
  if (!ult || em < ts[0].de || em > ult.de + ult.dura + 5000) return null;
  for (const t of ts) {
    if (em < t.de) return t.inicio;
    if (em < t.de + t.dura) return t.inicio + (em - t.de);
  }
  return ult.inicio + ult.dura;
}

/** A hora do relógio no ponto `pos` da gravação. */
export function emDe(a: Aula, pos: number): number {
  const ts = trechos(a);
  for (const t of ts) if (pos < t.inicio + t.dura) return t.de + Math.max(0, pos - t.inicio);
  const ult = ts[ts.length - 1];
  return ult ? ult.de + ult.dura : 0;
}

/** Onde tocar ao encostar no que foi escrito em `em`: um pouco antes, sem sair do pedaço contínuo. */
export function posDoToque(a: Aula, em: number): number | null {
  const p = posDe(a, em);
  if (p === null) return null;
  // Depois de uma pausa, não volta para antes dela.
  let desde = 0;
  trechos(a).forEach((t, i, ts) => { if (i > 0 && t.de - (ts[i - 1].de + ts[i - 1].dura) > 1500 && t.inicio <= p) desde = t.inicio; });
  return Math.max(desde, p - VOLTA_MS);
}

export const aulaDe = (aulas: Aula[], em: number): Aula | undefined => aulas.find((a) => posDe(a, em) !== null);

/** 754000 → "12:34"; com hora, "1:02:34". */
export function relogio(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), z = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${z(m)}:${z(s % 60)}` : `${m}:${z(s % 60)}`;
}

/** Põe a hora no que é novo na cena (o que já existia fica como está). */
export function carimbar<T extends { id: string; em?: number }>(novos: T[], antes: { id: string }[] | undefined, em: number | null): T[] {
  if (em === null) return novos;
  const tinha = new Set((antes ?? []).map((e) => e.id));
  let mudou = false;
  const r = novos.map((e) => { if (e.em !== undefined || tinha.has(e.id)) return e; mudou = true; return { ...e, em }; });
  return mudou ? r : novos;
}

/** Junta as frases da transcrição em parágrafos: quebra numa pausa maior ou quando já está longo. */
export function emParagrafos(frases: { de: number; ate: number; texto: string }[], pausa = 2500, longo = 420): FalaAula[] {
  const saida: FalaAula[] = [];
  let fim = 0;
  for (const f of frases) {
    const tx = f.texto.replace(/\s+/g, " ").trim();
    if (!tx) continue;
    const u = saida[saida.length - 1];
    const cabe = u && f.de - fim < pausa && (u.texto.length < longo || !/[.!?…]$/.test(u.texto)) && u.texto.length < longo * 2;
    if (cabe) u.texto += ` ${tx}`;
    else saida.push({ em: f.de, texto: tx });
    fim = f.ate;
  }
  return saida;
}
