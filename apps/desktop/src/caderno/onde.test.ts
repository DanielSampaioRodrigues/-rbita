import { describe, expect, it } from "vitest";
import { gravarOnde, lerOnde, ultimoCaderno } from "./onde";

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
