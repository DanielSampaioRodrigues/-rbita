import { describe, expect, it } from "vitest";
import { api } from "../api";
import { deSempre, jaPegas, limparPegas, listaEmTexto, naLista, porNaLista, secaoDe, secoesDe, separar, type Compra, type DadosCompra } from "./lista";

const compra = (titulo: string, estado: string, dados: Partial<DadosCompra> = {}): Compra => ({ id: titulo, tipo: "compra", titulo, notas: "", estado, paiId: null, criadoEm: 0, alteradoEm: 0, dados: { secao: "Mercado", vezes: 0, entrou: 0, ...dados } });

describe("lista de compras", () => {
  it("separa vários produtos escritos de uma vez", () => {
    expect(separar("comprar leite, pão e 2 cafés")).toEqual(["Leite", "Pão", "2 cafés"]);
    expect(separar("Preciso comprar ração do Bento.")).toEqual(["Ração do Bento"]);
    expect(separar("leite; Leite\nsabão")).toEqual(["Leite", "Sabão"]);
    expect(separar("  ")).toEqual([]);
  });

  it("adivinha onde se compra, e aprende com o que já foi comprado", () => {
    expect(secaoDe("Ração do Bento")).toBe("Pets");
    expect(secaoDe("protetor solar")).toBe("Farmácia");
    expect(secaoDe("Banana")).toBe("Mercado");
    expect(secaoDe("banana", [compra("Banana", "guardada", { secao: "Feira" })])).toBe("Feira");
  });

  it("junta por lugar, com os de fábrica primeiro", () => {
    expect(secoesDe([compra("a", "pegar", { secao: "Papelaria" }), compra("b", "pegar", { secao: "Pets" }), compra("c", "pegar")])).toEqual(["Mercado", "Pets", "Papelaria"]);
  });

  it("vira texto para mandar a alguém", () => {
    expect(listaEmTexto([{ ...compra("Leite", "pegar"), notas: "sem lactose" }, compra("Areia", "pegar", { secao: "Pets" }), compra("Pão", "peguei")])).toBe("Mercado:\n- Leite (sem lactose)\n\nPets:\n- Areia");
  });

  it("limpar não apaga: vai para O de sempre e volta com o mesmo lugar", async () => {
    await porNaLista("café, arroz");
    const lista = async () => api.listarFichas<DadosCompra>("compra");
    expect(naLista(await lista()).map((c) => c.titulo)).toEqual(["Café", "Arroz"]);
    expect((await porNaLista("Cafe")).jaEstavam).toEqual(["Café"]);
    const cafe = naLista(await lista())[0];
    await api.salvarFicha({ ...cafe, estado: "peguei" });
    await limparPegas(await lista());
    expect(jaPegas(await lista())).toEqual([]);
    expect(deSempre(await lista()).map((c) => [c.titulo, c.dados.vezes])).toEqual([["Café", 1]]);
    await porNaLista("café");
    expect(naLista(await lista()).map((c) => c.titulo)).toEqual(["Arroz", "Café"]);
    expect((await lista()).length).toBe(2);
  });
});
