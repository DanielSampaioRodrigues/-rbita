import { beforeEach, describe, expect, it, vi } from "vitest";

// O armazenamento do aparelho, de mentira: um mapa em memória que grava tudo ou nada.
const loja = vi.hoisted(() => ({ dados: new Map<string, unknown>(), falhar: false, gravadas: [] as string[] }));
vi.mock("./cofreWeb", async (original) => ({
  ...(await original<typeof import("./cofreWeb")>()),
  ler: async (c: string) => loja.dados.get(c),
  lerVarios: async (cs: string[]) => cs.map((c) => loja.dados.get(c)),
  listarChaves: async () => [...loja.dados.keys()],
  gravarTudo: async (valores: [string, unknown][], apagar: string[] = []) => {
    if (loja.falhar) throw new DOMException("cheio", "QuotaExceededError");
    loja.gravadas = valores.map(([c]) => c);
    for (const [c, v] of valores) loja.dados.set(c, v);
    for (const c of apagar) loja.dados.delete(c);
  },
  apagarComeco: async (p: string) => { for (const c of [...loja.dados.keys()]) if (c.startsWith(p)) loja.dados.delete(c); },
}));
const { aleatorio, chaveDosDados, rotuloDados, trancar } = await import("./cofreWeb");
const { BancoGuardado, copiaDeAntes, limparCopias } = await import("./partes");
type Guardado = import("./partes").Guardado;

const PARTE = 1000;
/** Um motor de mentira: um bloco de bytes com marcas, como o de verdade (crates/partes). */
class MotorFalso {
  bytes = new Uint8Array();
  marcas = new Set<number>();
  abrir_de_bytes(b: Uint8Array) { this.bytes = b.slice(); this.marcas = new Set(Array.from({ length: Math.ceil(b.length / PARTE) }, (_, i) => i)); return 1; }
  receber(n: number) { this.bytes = new Uint8Array(n); this.marcas.clear(); }
  receber_parte(p: number, b: Uint8Array) { this.bytes.set(b, p); }
  abrir_recebido() { return 1; }
  tamanho() { return this.bytes.length; }
  tamanho_da_parte() { return PARTE; }
  partes_mudadas() { const r = Uint32Array.from([...this.marcas].sort((a, b) => a - b)); this.marcas.clear(); return r; }
  parte(i: number) { return this.bytes.slice(i * PARTE, (i + 1) * PARTE); }
  marcar_partes(l: Uint32Array) { l.forEach((i) => this.marcas.add(i)); }
  escrever(p: number, v: number) { this.bytes[p] = v; this.marcas.add(Math.floor(p / PARTE)); }
}
const banco = () => loja.dados.get("banco") as Guardado;
const encher = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31) % 251);

describe("banco em pedaços", () => {
  let chave: CryptoKey;
  beforeEach(async () => {
    loja.dados.clear();
    loja.falhar = false;
    chave = await chaveDosDados(aleatorio(32));
  });
  const novo = async (n: number) => {
    const m = new MotorFalso();
    m.abrir_de_bytes(encher(n));
    const b = BancoGuardado.novo(m, "id-1", chave);
    await b.guardar();
    return { m, b };
  };
  const reabrir = async () => {
    const m = new MotorFalso();
    return { m, b: await BancoGuardado.abrir(m, "id-1", chave, banco()) };
  };

  it("volta igual, e uma mudança pequena grava só o pedaço dela", async () => {
    const { m, b } = await novo(120_500); // 121 pedaços: mais de um lote ao abrir
    expect((await reabrir()).m.bytes).toEqual(m.bytes);
    m.escrever(5_500, 9);
    await b.guardar();
    expect(loja.gravadas).toHaveLength(2); // o pedaço e o mapa
    expect((await reabrir()).m.bytes).toEqual(m.bytes);
    loja.gravadas = [];
    await b.guardar();
    expect(loja.gravadas).toHaveLength(0);
  });

  it("encolheu: os pedaços que sobram somem", async () => {
    const { m, b } = await novo(10_000);
    m.bytes = m.bytes.slice(0, 3_200);
    m.marcas = new Set([3]);
    await b.guardar();
    expect([...loja.dados.keys()].filter((c) => c.startsWith("banco/"))).toHaveLength(4);
    expect((await reabrir()).m.bytes).toEqual(m.bytes);
  });

  it("sem espaço: o que estava guardado continua valendo, e a próxima tentativa leva tudo", async () => {
    const { m, b } = await novo(5_000);
    const antes = m.bytes.slice();
    m.escrever(1_200, 1);
    loja.falhar = true;
    await expect(b.guardar()).rejects.toThrow("cheio");
    expect((await reabrir()).m.bytes).toEqual(antes);
    loja.falhar = false;
    m.escrever(4_100, 2);
    await b.guardar();
    expect((await reabrir()).m.bytes).toEqual(m.bytes);
  });

  it("abre o banco guardado inteiro (até a 0.59) e passa para pedaços ao gravar", async () => {
    const bytes = encher(4_300);
    loja.dados.set("banco", await trancar(chave, bytes, rotuloDados("id-1")));
    const { m, b } = await reabrir();
    expect(m.bytes).toEqual(bytes);
    m.escrever(10, 7);
    await b!.guardar();
    expect(banco().formato).toBe(2);
    expect((await reabrir()).m.bytes).toEqual(m.bytes);
  });

  it("chave errada devolve null; pedaço velho, trocado ou faltando é acusado", async () => {
    const { m, b } = await novo(3_000);
    expect(await BancoGuardado.abrir(new MotorFalso(), "id-1", await chaveDosDados(aleatorio(32)), banco())).toBeNull();
    const c = `banco/${banco().geracao}/1`, velho = loja.dados.get(c);
    m.escrever(1_100, 3);
    await b.guardar();
    const certo = loja.dados.get(c);
    loja.dados.set(c, velho);
    await expect(reabrir()).rejects.toThrow("incompletos");
    loja.dados.delete(c);
    await expect(reabrir()).rejects.toThrow("incompletos");
    loja.dados.set(c, certo);
    expect((await reabrir()).m.bytes).toEqual(m.bytes);
  });

  it("restaurar deixa cópia do que havia, e só as duas mais novas ficam", async () => {
    await novo(2_500);
    const geracoes = [banco().geracao];
    for (let i = 0; i < 4; i++) {
      vi.spyOn(Date, "now").mockReturnValue(1_000 + i);
      const m = new MotorFalso();
      m.abrir_de_bytes(encher(1_500 + i));
      await BancoGuardado.novo(m, "id-1", chave).guardar({ cofre: { i }, ...copiaDeAntes({ i: i - 1 }, banco()) });
      geracoes.push(banco().geracao);
      await limparCopias();
    }
    vi.restoreAllMocks();
    const copias = [...loja.dados.keys()].filter((c) => c.startsWith("antes-da-restauracao-"));
    expect(copias.sort()).toEqual(["antes-da-restauracao-1002", "antes-da-restauracao-1003"]);
    expect(new Set([...loja.dados.keys()].filter((c) => c.startsWith("banco/")).map((c) => c.split("/")[1]))).toEqual(new Set(geracoes.slice(-3)));
    // A cópia mais nova ainda abre.
    const copia = loja.dados.get("antes-da-restauracao-1003") as { banco: Guardado };
    const m = new MotorFalso();
    expect(await BancoGuardado.abrir(m, "id-1", chave, copia.banco)).not.toBeNull();
    expect(m.bytes).toEqual(encher(1_502));
  });
});
