import { describe, expect, it } from "vitest";
import { gravarOnde, lerOnde, quandoFoi, ultimoCaderno } from "./onde";

describe("onde parei em cada caderno", () => {
  it("guarda um por caderno, mesmo com duas trocas ao mesmo tempo", async () => {
    await Promise.all([gravarOnde("a", { pagina: "p1", n: 1, total: 4, quando: 10 }), gravarOnde("b", { pagina: "p9", n: 3, total: 5, quando: 20 })]);
    const o = await lerOnde();
    expect(o.a.pagina).toBe("p1");
    expect(o.b.n).toBe(3);
  });
  it("o último é o mais recente entre os que existem", async () => {
    const o = { a: { pagina: "p", n: 1, total: 1, quando: 10 }, b: { pagina: "p", n: 1, total: 1, quando: 20 } };
    expect(ultimoCaderno(o, ["a", "b", "c"])).toBe("b");
    expect(ultimoCaderno(o, ["a"])).toBe("a");
    expect(ultimoCaderno(o, ["c"])).toBeNull();
  });
});

describe("quando foi, em palavras", () => {
  const agora = new Date(2026, 11, 24, 9, 0);
  const em = (ano: number, mes: number, dia: number, hora = 12) => quandoFoi(new Date(ano, mes - 1, dia, hora).getTime(), agora);
  it("hoje, ontem, o dia da semana e depois a data", () => {
    expect(em(2026, 12, 24, 1)).toBe("hoje");
    expect(em(2026, 12, 23, 23)).toBe("ontem");
    expect(em(2026, 12, 21)).toBe("segunda");
    expect(em(2026, 12, 19)).toBe("sábado");
    expect(em(2026, 11, 3)).toMatch(/^3 de nov/);
    expect(em(2025, 11, 3)).toMatch(/2025/);
  });
});
