import { describe, expect, it } from "vitest";
import { api } from "../api";
import { guardarEm } from "../app/lugares";
import { expandir, somarDias } from "./datas";
import { porNaAgenda } from "./fichaNaAgenda";

const noDia = async (d: Date) => expandir(await api.listarEventos(d.getTime(), somarDias(d, 1).getTime()), d, somarDias(d, 1)).map((o) => o.evento.titulo);

describe("fichas na Agenda", () => {
  it("dia inteiro aparece só no próprio dia", async () => {
    const dia = new Date(2031, 4, 10);
    await porNaAgenda(null, { titulo: "Exame: raio X", data: "2031-05-10", hora: "", notas: "" });
    await guardarEm("agenda", "aniversário da mãe dia 10/5", new Date(2031, 4, 1, 9));
    expect((await noDia(dia)).sort()).toEqual(["Aniversário da mãe", "Exame: raio X"]);
    expect(await noDia(somarDias(dia, 1))).toEqual([]);
  });
  it("mudar a ficha muda o mesmo compromisso, e tirar tira", async () => {
    const id = await porNaAgenda(null, { titulo: "Mel: vacina", data: "2031-06-02", hora: "09:30", notas: "" });
    expect(await porNaAgenda(id, { titulo: "Mel: vacina", data: "2031-06-03", hora: "09:30", notas: "" })).toBe(id);
    expect(await noDia(new Date(2031, 5, 2))).toEqual([]);
    expect(await noDia(new Date(2031, 5, 3))).toEqual(["Mel: vacina"]);
    expect(await porNaAgenda(id, null)).toBeNull();
    expect(await noDia(new Date(2031, 5, 3))).toEqual([]);
  });
  it("remédio de todo dia repete e ocupa 15 minutos", async () => {
    const id = await porNaAgenda(null, { titulo: "Bento: remédio", data: "2031-07-01", hora: "08:00", notas: "", todoDia: true, minutos: 15 });
    expect(await noDia(new Date(2031, 6, 20))).toEqual(["Bento: remédio"]);
    const e = (await api.listarEventos(new Date(2031, 6, 1).getTime(), new Date(2031, 6, 2).getTime())).find((x) => x.id === id)!;
    expect(e.fim! - e.inicio).toBe(15 * 60_000);
  });
});
