import { expect, it } from "vitest";
import { enderecoDoRecado, montarRecado } from "./recado";

it("junta os detalhes só quando a pessoa deixa", () => {
  expect(montarRecado(" travou ", null)).toBe("travou");
  expect(montarRecado("travou", "Órbita 1")).toBe("travou\n\n---\nÓrbita 1");
});
it("preenche a página e nunca passa do tamanho que o navegador abre", () => {
  const u = new URL(enderecoDoRecado("Travou\nao abrir", "Travou\nao abrir"));
  expect(u.searchParams.get("title")).toBe("Travou");
  expect(u.searchParams.get("body")).toBe("Travou\nao abrir");
  expect(enderecoDoRecado("ção".repeat(4000), "ção".repeat(4000)).length).toBeLessThanOrEqual(6000);
});
