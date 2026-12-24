import { describe, expect, it } from "vitest";
import { novaFicha } from "../fichas";
import { contar, emOrdem, intervalos } from "./contaCiclo";

const c = (inicio: string, fim?: string) => novaFicha("ciclo", "Ciclo", { inicio, fim });

describe("conta do ciclo", () => {
  it("sem nada marcado, não conta nada", () => {
    expect(contar([], "2026-12-24")).toBeNull();
    expect(contar([c("2027-01-10")], "2026-12-24")).toBeNull();
  });

  it("com um começo só, usa 28 dias e uma janela larga", () => {
    expect(contar([c("2026-12-13")], "2026-12-24")).toMatchObject({ dia: 12, total: 28, base: 0, de: "2027-01-06", ate: "2027-01-14", passou: false, aberto: true, sangra: 5 });
  });

  it("usa a média da pessoa e estreita a janela quando os ciclos são parecidos", () => {
    const r = contar([c("2026-09-01"), c("2026-10-01"), c("2026-10-31"), c("2026-11-30")], "2026-12-10")!;
    expect(r).toMatchObject({ dia: 11, total: 30, base: 3, de: "2026-12-28", ate: "2027-01-01" });
  });

  it("não deixa um começo esquecido estragar a média", () => {
    const ord = emOrdem([c("2026-10-01"), c("2026-06-05"), c("2026-05-08"), c("2026-10-29")], "2026-12-24");
    expect(intervalos(ord)).toEqual([28, 28]);
  });

  it("no primeiro dia marca só um dia, e respeita o fim que a pessoa marcou", () => {
    expect(contar([c("2026-12-24")], "2026-12-24")!.sangra).toBe(1);
    expect(contar([c("2026-12-13", "2026-12-16")], "2026-12-24")).toMatchObject({ sangra: 4, aberto: false });
  });

  it("depois da janela só diz que passou; muito depois, para de contar", () => {
    expect(contar([c("2026-11-01")], "2026-12-24")!.passou).toBe(true);
    expect(contar([c("2026-06-01")], "2026-12-24")).toBeNull();
  });
});
