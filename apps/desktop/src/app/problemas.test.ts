// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { anotarProblema, detalhesTecnicos, limparMensagem, limparPilha, problemas } from "./problemas";

describe("o que vai junto ao contar um problema", () => {
  it("não leva o que a pessoa escreveu", () => {
    expect(limparMensagem(`Unexpected token 'h', "hoje a terapia foi difícil" is not valid JSON`)).toBe("Unexpected token “…” is not valid JSON");
    expect(limparMensagem("Não achei o caderno “Terapia da Ana”")).toBe("Não achei o caderno “…”");
    expect(limparMensagem("falhou para ana@exemplo.com em https://exemplo.com/ana?x=1")).toBe("falhou para … em …");
    expect(limparMensagem("x".repeat(900))).toHaveLength(160);
  });
  it("mantém o nome da peça que falhou", () => {
    expect(limparMensagem("Cannot read properties of undefined (reading 'map')")).toBe("Cannot read properties of undefined (reading 'map')");
  });
  it("da pilha, só arquivo, linha e coluna", () => {
    const chrome = "Error: segredo da pessoa\n    at Ta (https://site.com/orbita/app/assets/index-Ab12.js:10:2345)\n    at https://site.com/assets/Caderno-9.js:3:4";
    expect(limparPilha(chrome)).toEqual(["index-Ab12.js:10:2345", "Caderno-9.js:3:4"]);
    expect(limparPilha("Ta@https://site.com/assets/index-Ab12.js:10:2345\n@tauri://localhost/assets/x.js:1:2")).toEqual(["index-Ab12.js:10:2345", "x.js:1:2"]);
    expect(limparPilha(undefined)).toEqual([]);
  });
  it("não repete o mesmo problema e guarda só os últimos", () => {
    const e = new Error("falhou \"texto meu\"");
    anotarProblema("Agenda", e); anotarProblema("Agenda", e);
    expect(problemas()).toHaveLength(1);
    for (let i = 0; i < 20; i++) anotarProblema(`t${i}`, new Error("x"));
    expect(problemas()).toHaveLength(8);
    expect(detalhesTecnicos()).not.toContain("texto meu");
  });
});
