// O banco guardado em pedaços no aparelho: a cada mudança, tranca e grava só os pedaços tocados.
// Ver docs/decisoes/0015-guardar-em-pedacos.md.
//
// No IndexedDB:
//   "banco"                    o mapa: { iv, cifra, formato: 2, geracao }. A cifra tem, em JSON, o tamanho
//                              do banco e a marca (iv) de cada pedaço.
//   "banco/<geração>/<n>"      cada pedaço, trancado com a chave dos dados.
// Tudo entra numa transação só: ou o conjunto novo inteiro, ou fica o que havia. Até a 0.59 "banco"
// era o arquivo inteiro num valor; ele ainda abre, e vira pedaços na primeira gravação. (Uma versão
// antiga que encontre o mapa não consegue abri-lo e avisa, em vez de começar um banco vazio.)
import { apagarComeco, destrancar, gravarTudo, ler, lerVarios, listarChaves, rotuloDados, trancar, type Trancado } from "./cofreWeb";
import type { Motor } from "./motor";

/** O que está em "banco": o mapa dos pedaços (formato 2) ou o banco inteiro (antigo, sem `formato`). */
export interface Guardado extends Trancado { formato?: 2; geracao?: string }
interface Mapa { tamanho: number; parte: number; ivs: string[] }
type MotorDePartes = Pick<Motor, "tamanho" | "tamanho_da_parte" | "partes_mudadas" | "parte" | "marcar_partes" | "receber" | "receber_parte" | "abrir_recebido" | "abrir_de_bytes">;

const LOTE = 48; // 12 MB por vez ao abrir
const LAPIDE = "antes-da-restauracao-";
const COPIAS = 2;
const rotuloMapa = (id: string, g: string) => `orbita-mapa-v2:${id}:${g}`;
const rotuloParte = (id: string, g: string, i: number) => `orbita-parte-v2:${id}:${g}:${i}`;
const chaveParte = (g: string, i: number) => `banco/${g}/${i}`;
const hex = (u: Uint8Array) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
const novaGeracao = () => crypto.randomUUID().slice(0, 13);

export class DadosIncompletos extends Error {
  constructor(motivo: string) { super(`Os dados guardados neste aparelho estão incompletos (${motivo}).`); this.name = "DadosIncompletos"; }
}

/** Guarda e abre o banco de um cofre. Uma instância por banco aberto. */
export class BancoGuardado {
  private ivs: string[] = [];
  private constructor(private motor: MotorDePartes, private id: string, private chave: CryptoKey, private geracao: string) {}

  /** Banco novo ou vindo de um backup: já aberto no motor, com tudo por guardar. */
  static novo(motor: MotorDePartes, id: string, chave: CryptoKey): BancoGuardado {
    return new BancoGuardado(motor, id, chave, novaGeracao());
  }

  /** Abre no motor o que está no aparelho. Devolve null se a chave não abre. */
  static async abrir(motor: MotorDePartes, id: string, chave: CryptoKey, g: Guardado): Promise<BancoGuardado | null> {
    if (g.formato !== 2) {
      const bytes = await destrancar(chave, g, rotuloDados(id));
      if (!bytes) return null;
      motor.abrir_de_bytes(bytes);
      return BancoGuardado.novo(motor, id, chave);
    }
    const geracao = g.geracao ?? "";
    const aberto = await destrancar(chave, g, rotuloMapa(id, geracao));
    if (!aberto) return null;
    const mapa = JSON.parse(new TextDecoder().decode(aberto)) as Mapa;
    if (mapa.parte !== motor.tamanho_da_parte()) throw new DadosIncompletos("tamanho dos pedaços");
    const b = new BancoGuardado(motor, id, chave, geracao);
    b.ivs = mapa.ivs;
    motor.receber(mapa.tamanho);
    for (let de = 0; de < mapa.ivs.length; de += LOTE) {
      const indices = mapa.ivs.slice(de, de + LOTE).map((_, k) => de + k);
      const lidos = await lerVarios<Trancado>(indices.map((i) => chaveParte(geracao, i)));
      await Promise.all(indices.map(async (i, k) => {
        const t = lidos[k];
        // A marca prova que é o pedaço desta versão do banco, e não um mais velho.
        if (!t || hex(t.iv) !== mapa.ivs[i]) throw new DadosIncompletos(`pedaço ${i}`);
        const bytes = await destrancar(chave, t, rotuloParte(id, geracao, i));
        if (!bytes) throw new DadosIncompletos(`pedaço ${i} não abriu`);
        motor.receber_parte(i * mapa.parte, bytes);
      }));
    }
    motor.abrir_recebido();
    return b;
  }

  /** Grava o que mudou desde a última vez. `junto`: outros valores que precisam entrar na mesma hora. */
  async guardar(junto: Record<string, unknown> = {}): Promise<void> {
    const { motor, geracao, id, chave } = this;
    // Sem nada no meio: o retrato é de um instante só, mesmo que a pessoa continue escrevendo.
    const indices = Array.from(motor.partes_mudadas());
    const tamanho = motor.tamanho();
    const abertos: (Uint8Array | null)[] = indices.map((i) => motor.parte(i));
    const extras = Object.keys(junto).length > 0;
    const total = Math.ceil(tamanho / motor.tamanho_da_parte());
    if (!indices.length && total === this.ivs.length && !extras) return;
    try {
      const valores: [string, unknown][] = Object.entries(junto);
      const ivs = this.ivs.slice(0, total);
      for (let k = 0; k < indices.length; k++) {
        const i = indices[k];
        const t = await trancar(chave, abertos[k]!, rotuloParte(id, geracao, i));
        abertos[k] = null; // solta a memória aos poucos: na primeira vez vai o banco inteiro
        ivs[i] = hex(t.iv);
        valores.push([chaveParte(geracao, i), t]);
      }
      for (let i = 0; i < total; i++) if (!ivs[i]) throw new Error(`pedaço ${i} sem marca`);
      const mapa: Mapa = { tamanho, parte: motor.tamanho_da_parte(), ivs };
      const t = await trancar(chave, new TextEncoder().encode(JSON.stringify(mapa)), rotuloMapa(id, geracao));
      valores.push(["banco", { ...t, formato: 2, geracao } satisfies Guardado]);
      await gravarTudo(valores, this.ivs.slice(total).map((_, k) => chaveParte(geracao, total + k)));
      this.ivs = ivs;
    } catch (e) {
      motor.marcar_partes(Uint32Array.from(indices));
      throw e;
    }
  }
}

/** O que gravar junto com um banco restaurado, para o de antes não se perder. Os pedaços dele ficam onde estão. */
export const copiaDeAntes = (cofre: unknown, banco: Guardado | undefined): Record<string, unknown> =>
  cofre && banco ? { [`${LAPIDE}${Date.now()}`]: { cofre, banco } } : {};

/** Cada restauração deixa uma cópia do que havia. Ficam as duas mais novas; as outras só ocupariam espaço. */
export async function limparCopias(): Promise<void> {
  const chaves = await listarChaves();
  const copias = chaves.filter((c) => c.startsWith(LAPIDE)).sort((a, b) => Number(b.slice(LAPIDE.length)) - Number(a.slice(LAPIDE.length)));
  const usadas = new Set<string>();
  for (const c of ["banco", ...copias.slice(0, COPIAS)]) {
    const v = await ler<Guardado | { banco: Guardado }>(c);
    const g = v && ("banco" in v ? v.banco.geracao : v.geracao);
    if (g) usadas.add(g);
  }
  const soltas = new Set(chaves.filter((c) => c.startsWith("banco/")).map((c) => c.split("/")[1]).filter((g) => !usadas.has(g)));
  await gravarTudo([], copias.slice(COPIAS));
  for (const g of soltas) await apagarComeco(`banco/${g}/`);
}
