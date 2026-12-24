import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../api";
import { abertas, deVolta, feita, feitasHoje, mudarLugar, naoFeita, paraTrazer, porParaFazer, separarLinhas, type DadosFazer, type Fazer } from "./listaFazer";

const AGORA = new Date(2026, 11, 24, 14, 20);
const ontem = new Date(2026, 11, 23, 22, 0).getTime();
const f = (id: string, ordem: number, x: Partial<Fazer> = {}): Fazer => ({ id, tipo: "fazer", titulo: id, notas: "", estado: "aberta", paiId: null, criadoEm: 0, alteradoEm: 0, dados: { ordem, vezes: 0, feitaEm: 0 }, ...x });
const ler = () => api.listarFichas<DadosFazer>("fazer");
const nomes = (l: Fazer[]) => l.map((x) => x.titulo);

describe("escrever", () => {
  it("uma coisa por linha, sem os marcadores de quem cola de outro lugar", () => {
    expect(separarLinhas("- Lavar a louça\n• ligar para a vó\r\n\n3) pagar a luz\n[ ] regar\n- [x] varrer")).toEqual(["Lavar a louça", "ligar para a vó", "pagar a luz", "regar", "varrer"]);
  });
  it("vírgula, hífen no meio e número no começo são do texto", () => {
    expect(separarLinhas("Lavar roupa, louça e chão")).toEqual(["Lavar roupa, louça e chão"]);
    expect(separarLinhas("Pós-aula: revisar\n2 capítulos do livro\n10.000 passos")).toEqual(["Pós-aula: revisar", "2 capítulos do livro", "10.000 passos"]);
  });
  it("linha repetida entra uma vez; vazio não entra", () => {
    expect(separarLinhas("Regar\nregar\n   \n-\n- ")).toEqual(["Regar"]);
  });
});

describe("a lista de hoje", () => {
  const lista = [f("b", 2), f("a", 1), f("ontem", 0, { estado: "feita", dados: { ordem: 0, vezes: 3, feitaEm: ontem } }), f("agora", 0, { estado: "feita", dados: { ordem: 0, vezes: 1, feitaEm: AGORA.getTime() } }), f("guardada", 0, { estado: "depois" })];
  it("abertas na ordem da pessoa; feitas hoje ficam; as de ontem saem", () => {
    expect(nomes(abertas(lista))).toEqual(["a", "b"]);
    expect(nomes(feitasHoje(lista, AGORA))).toEqual(["agora"]);
  });
  it("o que saiu dá para trazer de novo", () => {
    const { depois, jaFeitas } = paraTrazer(lista, AGORA);
    expect([nomes(depois), nomes(jaFeitas)]).toEqual([["guardada"], ["ontem"]]);
    const volta = deVolta(jaFeitas[0], lista);
    expect([volta.estado, volta.dados.vezes, volta.dados.feitaEm]).toEqual(["aberta", 3, 0]);
    expect(nomes(abertas([...lista, { ...volta, titulo: "volta" }]))).toEqual(["a", "b", "volta"]);
  });
  it("riscar e tirar o risco não deixa sobra", () => {
    const a = f("a", 1);
    expect(naoFeita(feita(a, 5))).toEqual(a);
  });
});

describe("mudar de lugar", () => {
  const mudar = (l: Fazer[], id: string, para: number) => { const novos = new Map(mudarLugar(l, id, para).map((x) => [x.id, x])); return l.map((x) => novos.get(x.id) ?? x); };
  const base = [f("a", 1024), f("b", 2048), f("c", 3072), f("d", 4096)];
  it("para o começo, o meio e o fim, gravando uma só", () => {
    expect(nomes(abertas(mudar(base, "c", 0)))).toEqual(["c", "a", "b", "d"]);
    expect(nomes(abertas(mudar(base, "a", 2)))).toEqual(["b", "c", "a", "d"]);
    expect(nomes(abertas(mudar(base, "a", 99)))).toEqual(["b", "c", "d", "a"]);
    expect(mudarLugar(base, "a", 2)).toHaveLength(1);
    expect(mudarLugar(base, "a", 0)).toEqual([]);
    expect(mudarLugar(base, "nada", 1)).toEqual([]);
  });
  it("trocar muitas vezes no mesmo ponto não embaralha", () => {
    let l = base;
    for (let i = 0; i < 200; i++) { const fila = nomes(abertas(l)); l = mudar(l, fila[2], 1); expect(nomes(abertas(l))).toEqual([fila[0], fila[2], fila[1], fila[3]]); }
  });
});

describe("guardar", () => {
  beforeEach(async () => { for (const x of await ler()) await api.excluirFicha(x.id); });
  it("entra no fim, e o que já foi escrito volta em vez de repetir", async () => {
    expect(await porParaFazer("Lavar a louça\nRegar as plantas")).toEqual({ postas: ["Lavar a louça", "Regar as plantas"], jaEstavam: [] });
    const [louca] = abertas(await ler());
    await api.salvarFicha(feita(louca));
    expect(await porParaFazer("lavar a louca")).toEqual({ postas: ["Lavar a louça"], jaEstavam: [] });
    const agora = await ler();
    expect(agora).toHaveLength(2);
    expect(nomes(abertas(agora))).toEqual(["Regar as plantas", "Lavar a louça"]);
    expect(abertas(agora)[1].dados.vezes).toBe(1);
    expect((await porParaFazer("regar as plantas")).jaEstavam).toEqual(["Regar as plantas"]);
  });
});
