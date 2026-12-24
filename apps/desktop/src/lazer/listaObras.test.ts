import { describe, expect, it } from "vitest";
import { contraste } from "@orbita/temas";
import { CORES, corDe, lerObra, mostrar, obraNova, sortear, type Obra } from "./listaObras";

const obra = (titulo: string, estado: string, especie: Obra["dados"]["especie"] = "filme", criadoEm = 0): Obra => ({ ...obraNova(especie, titulo), id: titulo, estado, criadoEm });

describe("lazer", () => {
  it("entende o que a pessoa escreve no campo do alto", () => {
    expect(lerObra("assistir Bacurau, indicação da Bia")).toEqual({ titulo: "Bacurau", especie: "filme", indicou: "Bia" });
    expect(lerObra("quero ver a série Cidade Invisível (indicado pelo Léo)")).toEqual({ titulo: "Cidade Invisível", especie: "serie", indicou: "Léo" });
    expect(lerObra("ouvir clube da esquina")).toEqual({ titulo: "Clube da esquina", especie: "disco", indicou: "" });
    expect(lerObra("livro A hora da estrela")).toEqual({ titulo: "A hora da estrela", especie: "livro", indicou: "" });
    expect(lerObra("disco: Transa")?.titulo).toBe("Transa");
  });
  it("não confunde com outra coisa", () => {
    for (const x of ["ver se a porta fechou", "ler a segunda parte", "filme", "devolver o livro", "livro da biblioteca", "filme com a Bia", "capa do livro novo"]) expect(lerObra(x)).toBeNull();
  });
  it("mostra primeiro o que está no meio, e filtra", () => {
    const os = [obra("a", "favorito", "disco"), obra("b", "quero", "filme", 1), obra("c", "indo", "serie"), obra("d", "quero", "livro", 2)];
    expect(mostrar(os, "tudo").map((o) => o.id)).toEqual(["c", "d", "b", "a"]);
    expect(mostrar(os, "favoritos").map((o) => o.id)).toEqual(["a"]);
    expect(mostrar(os, "livro").map((o) => o.id)).toEqual(["d"]);
  });
  it("sorteia só entre o que a pessoa quer conhecer, sem repetir a última", () => {
    const os = [obra("a", "quero"), obra("b", "quero"), obra("c", "favorito")];
    expect(sortear(os, "a", 0)?.id).toBe("b");
    expect(sortear(os, "a", 0.99)?.id).toBe("b");
    expect(sortear([obra("a", "quero")], "a", 0.5)?.id).toBe("a");
    expect(sortear([obra("c", "favorito")], null)).toBeNull();
  });
  it("a capa nasce sempre igual, e o branco é legível em todas", () => {
    expect(corDe("Aquarius")).toBe(corDe("aquárius"));
    for (const c of CORES) expect(contraste("#ffffff", c)).toBeGreaterThanOrEqual(4.5);
  });
});
