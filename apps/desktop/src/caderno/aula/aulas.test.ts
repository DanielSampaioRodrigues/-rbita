import { describe, expect, it } from "vitest";
import { aulaDe, carimbar, duracao, emDe, emParagrafos, falasEmHtml, lerAulas, lerTextoAula, posDe, posDoToque, relogio, trechos, type Aula } from "./aulas";

// Dois pedaços seguidos, uma pausa de um minuto e mais um pedaço.
const A: Aula = {
  id: "a", nome: "Neuro", criadaEm: 1_000_000, marcas: [],
  pedacos: [
    { anexoId: "1", nome: "1.webm", de: 1_000_000, dura: 60_000, bytes: 10 },
    { anexoId: "2", nome: "2.webm", de: 1_060_000, dura: 30_000, bytes: 5 },
    { anexoId: "3", nome: "3.webm", de: 1_150_000, dura: 60_000, bytes: 10 },
  ],
};

describe("aula gravada", () => {
  it("lê só o que está inteiro e põe os pedaços na ordem", () => {
    expect(lerAulas(null)).toEqual([]);
    expect(lerAulas([{ nome: "sem id" }, { id: "x", pedacos: [{ anexoId: "b", de: 20, dura: 5 }, { anexoId: "a", de: 10, dura: 5 }, { de: 1 }], marcas: [{ em: 3, tipo: "outra" }, { em: 12, tipo: "duvida" }] }]))
      .toEqual([{ id: "x", nome: "", criadaEm: 10, pedacos: [{ anexoId: "a", nome: "", de: 10, dura: 5, bytes: 0 }, { anexoId: "b", nome: "", de: 20, dura: 5, bytes: 0 }], marcas: [{ em: 12, tipo: "duvida" }] }]);
    expect(lerTextoAula(null)).toEqual({ prontos: [], falas: [] });
    expect(lerTextoAula({ prontos: ["a", 3], falas: [{ em: 1, texto: " " }, { em: 2, texto: "oi" }, 3] })).toEqual({ prontos: ["a"], falas: [{ em: 2, texto: "oi" }] });
    expect(falasEmHtml("A < B", [{ em: 7.4, texto: "x & y" }])).toBe('<h2>A &lt; B</h2><p data-em="7">x &amp; y</p>');
  });

  it("acha o som da hora em que algo foi escrito, pulando a pausa", () => {
    expect(duracao(A)).toBe(150_000);
    expect(trechos(A).map((t) => t.inicio)).toEqual([0, 60_000, 90_000]);
    expect(posDe(A, 1_010_000)).toBe(10_000);
    expect(posDe(A, 1_070_000)).toBe(70_000);
    expect(posDe(A, 1_100_000)).toBe(90_000); // escreveu durante a pausa
    expect(posDe(A, 1_160_000)).toBe(100_000);
    expect(posDe(A, 1_213_000)).toBe(150_000); // logo depois de parar
    expect(posDe(A, 999_999)).toBeNull();
    expect(posDe(A, 1_300_000)).toBeNull();
    expect(aulaDe([A], 1_010_000)).toBe(A);
    expect(aulaDe([A], 5)).toBeUndefined();
  });

  it("a volta é exata: do som para a hora e da hora para o som", () => {
    for (const pos of [0, 59_000, 60_000, 89_999, 90_000, 149_000]) expect(posDe(A, emDe(A, pos))).toBe(pos);
    expect(emDe(A, 999_999)).toBe(1_210_000);
  });

  it("tocar na escrita volta um pouco antes, sem passar da pausa nem do começo", () => {
    expect(posDoToque(A, 1_010_000)).toBe(6_000);
    expect(posDoToque(A, 1_061_000)).toBe(57_000);
    expect(posDoToque(A, 1_001_000)).toBe(0);
    expect(posDoToque(A, 1_151_000)).toBe(90_000);
    expect(posDoToque(A, 1)).toBeNull();
  });

  it("mostra o tempo", () => {
    expect([0, 754_000, 3_754_000].map(relogio)).toEqual(["0:00", "12:34", "1:02:34"]);
  });

  it("carimba só o que é novo", () => {
    const antes = [{ id: "a" }];
    const cena: { id: string; em?: number }[] = [{ id: "a" }, { id: "b" }, { id: "c", em: 5 }];
    expect(carimbar(cena, antes, 9)).toEqual([{ id: "a" }, { id: "b", em: 9 }, { id: "c", em: 5 }]);
    expect(carimbar(cena, antes, null)).toBe(cena);
    expect(carimbar(antes, antes, 9)).toBe(antes);
  });

  it("junta as frases em parágrafos pelas pausas", () => {
    const f = (de: number, ate: number, texto: string) => ({ de, ate, texto });
    expect(emParagrafos([f(0, 1000, " O sono "), f(1200, 2000, "guarda a memória."), f(6000, 7000, "Outra coisa."), f(7100, 7200, "")]))
      .toEqual([{ em: 0, texto: "O sono guarda a memória." }, { em: 6000, texto: "Outra coisa." }]);
    const longas = Array.from({ length: 12 }, (_x, i) => f(i * 1000, i * 1000 + 900, "Uma frase com um tamanho comum, para encher a linha."));
    expect(emParagrafos(longas).length).toBe(2);
  });
});
