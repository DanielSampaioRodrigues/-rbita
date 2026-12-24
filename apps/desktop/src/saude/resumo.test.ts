import { describe, expect, it } from "vitest";
import type { Remedio, RegistroSaude } from "../api";
import { montarResumo } from "./resumo";

const rem = (over: Partial<Remedio>): Remedio => ({
  id: "r", nome: "Remédio", dose: "1 comprimido", horarios: ["08:00"], estoque: null, porDose: 1, receita: null, estado: "ativo", criadoEm: 0, ...over,
});
const reg = (over: Partial<RegistroSaude>): RegistroSaude => ({ id: "x", tipo: "sono", momento: 0, intensidade: null, nota: "", ...over });

// Formatador fixo para o teste não depender de fuso nem de locale.
const fmt = (ms: number) => `m${ms}`;

describe("resumo para a consulta", () => {
  it("lista os remédios ativos e ignora os pausados", () => {
    const texto = montarResumo({
      remedios: [rem({ nome: "Sertralina", estoque: 10, receita: "2026-11-30" }), rem({ nome: "Pausado", estado: "pausado" })],
      registros: [],
      periodoDias: 30,
      ate: "2026-10-26",
      formatarMomento: fmt,
    });
    expect(texto).toContain("**Sertralina** — 1 comprimido, às 08:00. Estoque: 10. Receita até 30/11/2026.");
    expect(texto).not.toContain("Pausado");
    expect(texto).toContain("Nenhum registro no período.");
  });

  it("conta os registros por tipo e tira a média da intensidade", () => {
    const texto = montarResumo({
      remedios: [],
      registros: [
        reg({ id: "a", tipo: "sono", intensidade: 2, momento: 100 }),
        reg({ id: "b", tipo: "sono", intensidade: 4, momento: 200 }),
        reg({ id: "c", tipo: "sobrecarga", intensidade: null, nota: "barulho", momento: 300 }),
      ],
      periodoDias: 7,
      ate: "2026-10-26",
      formatarMomento: fmt,
    });
    expect(texto).toContain("Nenhum remédio em uso.");
    expect(texto).toContain("**Sono**: 2 registros (média 3,0 de 5).");
    expect(texto).toContain("**Sobrecarga sensorial**: 1 registro.");
    // Registros do mais novo para o mais antigo.
    expect(texto.indexOf("m300")).toBeLessThan(texto.indexOf("m200"));
    expect(texto).toContain("m300 — Sobrecarga sensorial: barulho");
  });

  it("inclui o que fez bem, os gatilhos e as perguntas em aberto", () => {
    const texto = montarResumo({
      remedios: [],
      registros: [
        reg({ id: "a", tipo: "coisa_boa", intensidade: 4, momento: 100 }),
        reg({ id: "b", tipo: "sobrecarga", nota: "Gatilhos: Barulho, Luz\nno ônibus", momento: 200 }),
      ],
      periodoDias: 7,
      ate: "2026-10-26",
      formatarMomento: fmt,
      perguntas: [{ profissional: "Dra. Ana", texto: "posso mudar o horário?" }],
    });
    expect(texto).toContain("### O que fez bem");
    expect(texto).toContain("**Coisa boa**: 1 registro (média 4,0 de 5).");
    expect(texto).toContain("Gatilhos de sobrecarga anotados: Barulho, Luz.");
    expect(texto).toContain("m200 — Sobrecarga sensorial: Gatilhos: Barulho, Luz · no ônibus");
    expect(texto).toContain("- posso mudar o horário? (Dra. Ana)");
  });

  it("mostra só as partes escolhidas, com as perguntas primeiro", () => {
    const texto = montarResumo({
      remedios: [rem({ nome: "Sertralina" })], registros: [], periodoDias: 30, ate: "2026-12-24", formatarMomento: fmt,
      perguntas: [{ profissional: "Helena", texto: "Posso tomar de manhã?" }], exames: ["Hemograma: 8 de janeiro"], ciclo: ["Dia 12"],
      partes: ["exames", "ciclo", "perguntas"],
    });
    expect(texto).toContain("Em 24/12/2026.");
    expect(texto).not.toContain("Sertralina");
    expect(texto).not.toContain("Como venho me sentindo");
    expect(texto.indexOf("Posso tomar de manhã? (Helena)")).toBeLessThan(texto.indexOf("- Hemograma: 8 de janeiro"));
    expect(texto).toContain("## Ciclo menstrual\n- Dia 12");
  });
});
