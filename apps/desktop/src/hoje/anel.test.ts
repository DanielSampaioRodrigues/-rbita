import { describe, expect, it } from "vitest";
import type { Ocorrencia } from "../agenda/datas";
import { arco, faixasDoDia, horaDecimal, horaTexto, ponto, situacaoDe } from "./anel";

const dia = new Date(2026, 11, 17);
const oc = (id: string, h1: number, h2: number | null, extra: Record<string, unknown> = {}): Ocorrencia => ({
  evento: { id, titulo: id, inicio: 0, fim: null, diaInteiro: false, repeticao: null, modelo: false, notas: "", excecoes: [], ...extra } as Ocorrencia["evento"],
  inicio: new Date(2026, 11, 17, Math.floor(h1), Math.round((h1 % 1) * 60)),
  fim: h2 === null ? null : new Date(2026, 11, 17, Math.floor(h2), Math.round((h2 % 1) * 60)),
  dia: "2026-12-17",
});

describe("anel do dia", () => {
  it("põe o meio-dia em cima, as 18h à direita, a meia-noite embaixo e as 6h à esquerda", () => {
    const perto = (p: [number, number], x: number, y: number) => { expect(p[0]).toBeCloseTo(x, 5); expect(p[1]).toBeCloseTo(y, 5); };
    perto(ponto(12, 100, 200), 200, 100);
    perto(ponto(18, 100, 200), 300, 200);
    perto(ponto(0, 100, 200), 200, 300);
    perto(ponto(6, 100, 200), 100, 200);
  });

  it("desenha arcos no sentido do relógio; o arco comprido (a noite) usa a volta maior", () => {
    expect(arco(14, 17.5, 150, 200)).toMatch(/A150 150 0 0 1 /);
    // Das 7h às 23h são 16 horas: mais de meia volta.
    expect(arco(7, 23, 150, 200)).toMatch(/A150 150 0 1 1 /);
    // Das 23h às 7h cruza a meia-noite: 8 horas, volta menor.
    expect(arco(23, 7, 150, 200)).toMatch(/A150 150 0 0 1 /);
  });

  it("escreve a hora", () => {
    expect(horaTexto(14.5)).toBe("14:30");
    expect(horaTexto(9)).toBe("09:00");
    expect(horaDecimal(new Date(2026, 0, 1, 11, 30))).toBe(11.5);
  });

  it("monta as faixas em ordem, sem os de dia inteiro, e dá um tamanho mínimo aos curtos", () => {
    const f = faixasDoDia([oc("b", 18.5, 19.5), oc("a", 14, 17.5), oc("inteiro", 0, null, { diaInteiro: true }), oc("lembrete", 21, null), oc("curto", 22, 22.1)], dia);
    expect(f.map((x) => x.id)).toEqual(["a:2026-12-17", "b:2026-12-17", "lembrete:2026-12-17", "curto:2026-12-17"]);
    expect(f[2]).toMatchObject({ ini: 21, fim: 21.5 });
    expect(f[3].fim).toBe(22.5);
  });

  it("corta nas bordas do dia o compromisso que vem de ontem ou passa da meia-noite", () => {
    const vira: Ocorrencia = { ...oc("festa", 22, null), fim: new Date(2026, 11, 18, 2, 0) };
    expect(faixasDoDia([vira], dia)[0]).toMatchObject({ ini: 22, fim: 24 });
  });

  it("guarda a cor do compromisso, quando tem", () => {
    expect(faixasDoDia([oc("a", 9, 10, { cor: "mar" })], dia)[0].cor).toBe("mar");
    expect(faixasDoDia([oc("a", 9, 10)], dia)[0].cor).toBeNull();
  });

  it("diz o que está acontecendo agora", () => {
    const f = faixasDoDia([oc("aula", 14, 17.5), oc("revisao", 18.5, 19.5)], dia);
    expect(situacaoDe(f, 11.8)).toEqual({ tipo: "livreAte", hora: 14 });
    expect(situacaoDe(f, 15)).toMatchObject({ tipo: "em", faixa: { titulo: "aula" } });
    expect(situacaoDe(f, 18)).toEqual({ tipo: "livreAte", hora: 18.5 });
    expect(situacaoDe(f, 20)).toEqual({ tipo: "livre" });
    expect(situacaoDe([], 9)).toEqual({ tipo: "livre" });
  });
});
