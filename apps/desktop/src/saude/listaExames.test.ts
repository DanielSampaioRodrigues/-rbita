import { describe, expect, it } from "vitest";
import type { Evento } from "../api";
import { dataCurta, quandoFoi } from "../agenda/datas";
import { diferencas } from "../agenda/fichaNaAgenda";
import { novaFicha } from "../fichas";
import { guardados, marcados, proximoNaSaude, vacinasEmOrdem, type DadosExame, type DadosVacina } from "./listaExames";

const ex = (nome: string, estado: string, data: string, hora = "", eventoId: string | null = null) => ({ ...novaFicha<DadosExame>("exame", nome, { data, hora, preparo: "", eventoId }, { estado }), id: nome });
const va = (nome: string, tomada: string, data: string) => ({ ...novaFicha<DadosVacina>("vacina", nome, { tomada, data, hora: "" }), id: nome });
const nomes = (l: { titulo: string }[]) => l.map((x) => x.titulo);

describe("exames e vacinas", () => {
  const es = [ex("Raio X", "marcado", ""), ex("Eletro", "marcado", "2027-01-15"), ex("Sangue", "marcado", "2027-01-08"), ex("Antigo", "pronto", "2026-03-01"), ex("Recente", "pronto", "2026-06-01"), ex("TSH", "esperando", "2026-12-10")];
  it("põe o mais próximo primeiro e os sem data no fim", () => expect(nomes(marcados(es))).toEqual(["Sangue", "Eletro", "Raio X"]));
  it("nos guardados, o que espera resultado vem antes", () => expect(nomes(guardados(es))).toEqual(["TSH", "Recente", "Antigo"]));
  it("vacinas com reforço marcado vêm antes das tomadas", () => expect(nomes(vacinasEmOrdem([va("Gripe", "2026-05-02", ""), va("Tétano", "2021-02-01", "2031-02-01"), va("Febre amarela", "2010-01-01", "")]))).toEqual(["Tétano", "Gripe", "Febre amarela"]));
  it("acha o próximo de hoje em diante", () => {
    expect(proximoNaSaude(es, [va("Hepatite", "", "2027-01-05")], "2026-12-24")).toMatchObject({ tipo: "vacina", ficha: { titulo: "Hepatite" } });
    expect(proximoNaSaude([ex("Velho", "marcado", "2026-01-01")], [], "2026-12-24")).toBeNull();
  });
});

describe("ficha e Agenda andam juntas", () => {
  const hoje = new Date(2026, 11, 24);
  const ev = (id: string, inicio: Date, diaInteiro = false): Evento => ({ id, titulo: "x", inicio: inicio.getTime(), fim: null, diaInteiro, repeticao: null, modelo: false, notas: "", excecoes: [] });
  it("traz a data mudada na Agenda, solta o que foi apagado lá e deixa o resto quieto", () => {
    const r = diferencas([ex("a", "marcado", "2027-01-08", "07:30", "ea"), ex("b", "marcado", "2027-01-09", "", "eb"), ex("c", "marcado", "2027-01-10", "", "ec"), ex("d", "marcado", "2027-01-10")], [ev("ea", new Date(2027, 0, 12, 9, 0)), ev("ec", new Date(2027, 0, 10), true)], hoje);
    expect(r.map((f) => [f.id, f.dados.data, f.dados.hora, f.dados.eventoId])).toEqual([["a", "2027-01-12", "09:00", "ea"], ["b", "2027-01-09", "", null]]);
  });
});

describe("datas em poucas letras", () => {
  it("diz o dia perto e só o ano longe", () => {
    expect(dataCurta("2027-01-08", "2026-12-24")).toBe("8 jan");
    expect(dataCurta("2031-02-01", "2026-12-24")).toBe("2031");
    expect(dataCurta("2026-12-24", "2026-12-24")).toBe("hoje");
  });
  it("conta os dias em palavras", () => {
    expect([quandoFoi("2026-12-25", "2026-12-24"), quandoFoi("2026-12-23", "2026-12-24"), quandoFoi("2026-12-12", "2026-12-24"), quandoFoi("2027-01-08", "2026-12-24")]).toEqual(["amanhã", "ontem", "há 12 dias", "em 15 dias"]);
  });
});
