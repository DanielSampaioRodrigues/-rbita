// @vitest-environment jsdom
import { expect, test } from "vitest";
import { novoEvento } from "./FormEvento";

const horaDe = (dia: Date, agora?: Date, modelo = false) => new Date(novoEvento(dia, modelo, agora).inicio).getHours();

test("um compromisso novo de hoje não nasce no passado", () => {
  const hoje = new Date(2026, 11, 24);
  expect(horaDe(hoje, new Date(2026, 11, 24, 7, 20))).toBe(9);
  expect(horaDe(hoje, new Date(2026, 11, 24, 18, 4))).toBe(19);
  // Perto da meia-noite, ele continua cabendo no mesmo dia.
  expect(horaDe(hoje, new Date(2026, 11, 24, 23, 40))).toBe(22);
  expect(horaDe(new Date(2026, 11, 25), new Date(2026, 11, 24, 18, 4))).toBe(9);
  expect(horaDe(hoje, new Date(2026, 11, 24, 18, 4), true)).toBe(9);
});
