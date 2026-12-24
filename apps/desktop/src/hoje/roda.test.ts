import { describe, expect, it } from "vitest";
import { costume, duracao, formaDaEnergia, inicioDaForte, pedacoDaEnergia, PONTOS, separarMarcas, type Marca } from "./roda";

const em = (dia: number, h: number, nivel: number) => ({ momento: new Date(2026, 11, dia, Math.floor(h), Math.round((h % 1) * 60)).getTime(), nivel });
const hoje = new Date(2026, 11, 24, 14, 30);

describe("a roda do dia e da energia", () => {
  it("sem nenhuma marca hoje, a roda fica lisa, mesmo com dias anteriores marcados", () => {
    const usual = costume([[{ hora: 9, nivel: 4 }], [{ hora: 10, nivel: 4 }], [{ hora: 11, nivel: 4 }]]);
    expect(usual).not.toBeNull();
    expect(Math.max(...formaDaEnergia([], 14.5, usual, true))).toBe(0);
    expect(inicioDaForte([], 14.5)).toBeNull();
  });

  it("separa as marcas de hoje das dos outros dias e passa o nível para 0 a 4", () => {
    const s = separarMarcas([em(24, 8, 1), em(23, 9, 5), em(23, 15, 3), em(24, 12.5, 4)], hoje);
    expect(s.hoje).toEqual([{ hora: 8, nivel: 0 }, { hora: 12.5, nivel: 3 }]);
    expect(s.antes).toHaveLength(1);
    expect(s.antes[0].map((m) => m.nivel)).toEqual([4, 2]);
  });

  it("com poucos dias marcados, não há costume (nada é inventado)", () => {
    expect(costume([[{ hora: 9, nivel: 4 }], [{ hora: 9, nivel: 2 }]])).toBeNull();
  });

  it("a faixa é mais grossa onde a energia foi maior", () => {
    const f = formaDaEnergia([{ hora: 8, nivel: 1 }, { hora: 12, nivel: 4 }], 14, null, true);
    expect(f).toHaveLength(PONTOS);
    expect(f[130]).toBeGreaterThan(f[80]);
    expect(f[130]).toBeCloseTo(4, 1);
  });

  it("mudar o nível de agora muda o que vem, e a força da mudança vai diminuindo", () => {
    const dias: Marca[][] = [1, 2, 3, 4].map(() => [{ hora: 9, nivel: 3 }, { hora: 15, nivel: 2 }, { hora: 20, nivel: 2 }]);
    const usual = costume(dias);
    const baixa = formaDaEnergia([{ hora: 14, nivel: 0 }], 14, usual, true), boa = formaDaEnergia([{ hora: 14, nivel: 4 }], 14, usual, true);
    expect(boa[150] - baixa[150]).toBeGreaterThan(2);
    expect(boa[220] - baixa[220]).toBeLessThan(boa[150] - baixa[150]);
  });

  it("com a estimativa escondida, logo depois de agora a faixa volta a ficar fina", () => {
    const f = formaDaEnergia([{ hora: 10, nivel: 4 }], 12, costume([[{ hora: 16, nivel: 4 }], [{ hora: 16, nivel: 4 }], [{ hora: 16, nivel: 4 }]]), false);
    expect(f[115]).toBeGreaterThan(3);
    expect(f[180]).toBeLessThan(0.1);
  });

  it("a parte forte começa na primeira marca", () => {
    expect(inicioDaForte([{ hora: 12, nivel: 1 }, { hora: 8, nivel: 2 }], 14)).toBeCloseTo(7.65);
    expect(pedacoDaEnergia(Array(PONTOS).fill(0), 5, 5)).toBe("");
    expect(pedacoDaEnergia(Array(PONTOS).fill(0), 5, 6)).toMatch(/^M.*Z$/);
  });

  it("diz a duração em linguagem comum", () => {
    expect([duracao(0.92), duracao(1), duracao(1.34), duracao(0)]).toEqual(["55 min", "1 h", "1 h 20 min", "1 min"]);
  });
});
