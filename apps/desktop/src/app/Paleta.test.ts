import { describe, expect, it } from "vitest";
import { doApp, filtrar } from "./coisas";

describe("buscar ou fazer algo", () => {
  const itens = [{ nome: "Saúde" }, { nome: "Psicologia da Saúde" }, { nome: "Caderno" }, { nome: "Estágio específico" }];
  it("acha sem acento e põe primeiro o que começa com o que foi escrito", () => {
    expect(filtrar(itens, "saude").map((i) => i.nome)).toEqual(["Saúde", "Psicologia da Saúde"]);
    expect(filtrar(itens, "ESTAGIO")[0].nome).toBe("Estágio específico");
  });
  it("sem nada escrito, devolve o começo da lista", () => {
    expect(filtrar(itens, "  ", 2)).toHaveLength(2);
  });
});

describe("a Ajuda e os Ajustes pela busca", () => {
  const nomes = (q: string) => doApp(q).map((c) => c.nome);
  it("acha pelo nome e por outra palavra", () => {
    expect(nomes("ajuda")[0]).toBe("Ajuda");
    expect(nomes("duvida")).toEqual(["Ajuda"]);
    expect(nomes("pin")).toContain("Segurança");
    expect(nomes("backup")[0]).toBe("Backup e nuvem");
  });
  it("não atrapalha quem está anotando", () => {
    expect(nomes("comprar leite")).toEqual([]);
    expect(nomes("dentista amanhã 15h")).toEqual([]);
    expect(nomes("a")).toEqual([]);
  });
});
