import type { Texto } from "@orbita/caderno";
import { describe, expect, it } from "vitest";
import { enquadrar, lugarAtual, lugaresDe, nomeDoLugar, type Lugar } from "./lugares";

const M = { altura: () => 30, largura: () => 80 };
const A: Lugar = { id: "a", nome: "Capítulos", x: 0, y: 0, w: 1000, h: 600 };
const B: Lugar = { id: "b", nome: "Capa", x: 2000, y: 0, w: 1000, h: 600 };

describe("lugares do quadro", () => {
  it("lê os guardados e ignora o que estiver estragado", () => {
    expect(lugaresDe({ lugares: [A, { id: "x", nome: "sem área" }, null] })).toEqual([A]);
    expect(lugaresDe(null)).toEqual([]);
  });
  it("enquadra a área inteira, dentro dos limites do zoom", () => {
    expect(enquadrar(A, { w: 500, h: 600 }, { min: 0.15, max: 4 })).toEqual({ z: 0.5, cx: 500, cy: 300 });
    expect(enquadrar({ x: 0, y: 0, w: 10, h: 10 }, { w: 500, h: 600 }, { min: 0.15, max: 1 }).z).toBe(1);
  });
  it("sabe em que lugar a pessoa está", () => {
    const tudo = { x: 50, y: 50, w: 2900, h: 500 };
    expect(lugarAtual({ x: 40, y: 20, w: 1000, h: 640 }, [A, B], tudo)).toBe(A);
    expect(lugarAtual({ x: 0, y: -600, w: 3000, h: 1800 }, [A, B], tudo)).toBe("tudo");
    // O quadro inteiro cabe na tela e o lugar é só parecido: diz "quadro inteiro".
    expect(lugarAtual({ x: -200, y: -300, w: 1600, h: 1000 }, [A], { x: 0, y: 0, w: 1000, h: 600 })).toBe("tudo");
    expect(lugarAtual({ x: 1200, y: 900, w: 700, h: 500 }, [A, B], tudo)).toBeNull();
    expect(lugarAtual(null, [A], tudo)).toBeNull();
  });
  it("sugere o título que está à vista; sem título, um número", () => {
    const t = (id: string, x: number, texto: string, tamanho: number): Texto => ({ tipo: "texto", id, x, y: 40, largura: 300, texto, cor: "#000", tamanho });
    const liso = (h: string) => h.replace(/<[^>]+>/g, " ");
    expect(nomeDoLugar([t("1", 10, "<p>nota</p>", 14), t("2", 60, "<p>Capítulos</p>", 40), t("3", 5000, "<p>Longe</p>", 90)], A, 0, M, liso)).toBe("Capítulos");
    expect(nomeDoLugar([], A, 2, M, liso)).toBe("Lugar 3");
  });
});
