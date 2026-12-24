import type { Cena } from "@orbita/caderno";
import { describe, expect, it } from "vitest";
import { comPasso, comTextoPronto, paginaDoPasso, type Historia } from "./historia";

const cena = (): Cena => ({ elementos: [] });

describe("desfazer do caderno", () => {
  it("volta a última coisa feita, em qualquer página, e refaz na mesma ordem", () => {
    let h: Record<string, Historia> = {};
    h.a = comPasso(h.a, cena(), 1);
    h.b = comPasso(h.b, cena(), 2);
    h.a = comPasso(h.a, cena(), 3);
    const feitos: (string | null)[] = [];
    for (;;) {
      const p = paginaDoPasso(h, -1);
      if (!p) break;
      feitos.push(p);
      h = { ...h, [p]: { ...h[p], i: h[p].i - 1 } };
    }
    expect(feitos).toEqual(["a", "b", "a"]);
    const refeitos: string[] = [];
    for (;;) {
      const p = paginaDoPasso(h, 1);
      if (!p) break;
      refeitos.push(p);
      h = { ...h, [p]: { ...h[p], i: h[p].i + 1 } };
    }
    expect(refeitos).toEqual(["a", "b", "a"]);
  });
  it("guarda até 50 passos por página", () => {
    let h: Historia | undefined;
    for (let i = 1; i <= 80; i++) h = comPasso(h, cena(), i);
    expect(h!.pilha.length).toBe(50);
    expect(h!.i).toBe(49);
    expect(h!.vez[49]).toBe(80);
  });
  it("criar a caixa e escrever é um passo só; em branco, nenhum", () => {
    const tx = (texto: string): Cena => ({ elementos: [{ tipo: "texto", id: "t", x: 0, y: 0, largura: 100, texto, cor: "#000", tamanho: 16 }] });
    const base = comPasso(undefined, { elementos: [] }, 1), criou = comPasso(base, tx(""), 2);
    const escreveu = comTextoPronto(criou, tx("<p>oi</p>"), "t", 3);
    expect([escreveu.i, escreveu.pilha.length, escreveu.vez.at(-1)]).toEqual([2, 3, 3]);
    expect(comTextoPronto(criou, { elementos: [] }, "t", 3)).toEqual(base);
    // Mudar um texto que já existia é um passo novo.
    expect(comTextoPronto(escreveu, tx("<p>oi, tudo?</p>"), "t", 4).i).toBe(3);
    expect(comTextoPronto(escreveu, tx("<p>oi</p>"), "t", 4)).toBe(escreveu);
  });
});
