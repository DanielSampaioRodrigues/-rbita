import { describe, expect, it } from "vitest";
import type { Elemento } from "@orbita/caderno";
import { copiarElementos } from "./biblioteca";
import { endereco, ligacoesDe } from "./Ligacoes";

describe("endereço de site", () => {
  it("completa e aceita só site", () => {
    expect(endereco("exemplo.com/farol")).toBe("https://exemplo.com/farol");
    expect(endereco(" http://a.org ")).toBe("http://a.org/");
    expect(endereco("exemplo.com:8080/x")).toBe("https://exemplo.com:8080/x");
    for (const ruim of ["", "duas palavras", "javascript:alert(1)", "file:///C:/Windows", "data:text/html,x", "palavra"]) expect(endereco(ruim)).toBeNull();
  });
});
describe("clipe das ligações", () => {
  it("um desenho de vários traços ligado de uma vez tem um clipe só, no canto de cima", () => {
    const ligacao = { id: "l1", tipo: "site" as const, alvo: "https://a.org/", nome: "a.org" };
    const forma = (id: string, x: number, y: number): Elemento => ({ tipo: "forma", id, forma: "retangulo", x1: x, y1: y, x2: x + 50, y2: y + 50, cor: "#000000", espessura: 2, ligacao });
    const l = ligacoesDe([forma("a", 10, 40), forma("b", 100, 20), { ...forma("c", 500, 500), ligacao: undefined }], { altura: () => 20 } as never);
    expect(l).toHaveLength(1);
    expect(l[0].x).toBeGreaterThanOrEqual(150);
    expect(l[0].y).toBeLessThanOrEqual(20);
  });
});
describe("copiar algo ligado", () => {
  it("a cópia leva ao mesmo lugar, com clipe próprio", () => {
    const f: Elemento = { tipo: "forma", id: "a", forma: "retangulo", x1: 0, y1: 0, x2: 9, y2: 9, cor: "#000000", espessura: 2, ligacao: { id: "l", tipo: "pagina", alvo: "p2", nome: "Página 2" } };
    const [c] = copiarElementos([f], 5, 5);
    expect(c.ligacao).toMatchObject({ tipo: "pagina", alvo: "p2" });
    expect(c.ligacao!.id).not.toBe("l");
  });
});
