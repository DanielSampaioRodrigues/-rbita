import type { Cena } from "@orbita/caderno";
import { describe, expect, it } from "vitest";
import { comPasso, paginaDoPasso, type Historia } from "./historia";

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
});
