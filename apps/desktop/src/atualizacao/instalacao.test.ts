import { describe, expect, it } from "vitest";
import { lido, recadoDaLoja } from "./instalacao";

function memoria() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const loja = { loja: true, dados: "nada" } as const;

describe("recados do Órbita da loja", () => {
  it("fora da loja não diz nada", () => {
    expect(recadoDaLoja({ loja: false, dados: "nada" }, "1.0.0", memoria())).toBeNull();
  });

  it("conta uma vez que a loja trocou a versão", () => {
    const m = memoria();
    expect(recadoDaLoja(loja, "1.0.0", m)).toBeNull();
    expect(recadoDaLoja(loja, "1.0.0", m)).toBeNull();
    expect(recadoDaLoja(loja, "1.1.0", m)).toBe("atualizou");
    // Fechou sem ler: conta de novo.
    expect(recadoDaLoja(loja, "1.1.0", m)).toBe("atualizou");
    lido("atualizou", "1.1.0", m);
    expect(recadoDaLoja(loja, "1.1.0", m)).toBeNull();
  });

  it("os dados que vieram do outro ficam à vista até a pessoa ler", () => {
    const m = memoria();
    expect(recadoDaLoja({ loja: true, dados: "veio" }, "1.0.0", m)).toBe("veio");
    expect(recadoDaLoja(loja, "1.0.0", m)).toBe("veio");
    lido("veio", "1.0.0", m);
    expect(recadoDaLoja(loja, "1.0.0", m)).toBeNull();
  });
});
