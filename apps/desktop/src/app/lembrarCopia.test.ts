import { describe, expect, it, vi } from "vitest";
vi.mock("../sincronia/ProvedorSincronia", () => ({ useSincronia: () => ({ ligada: false }) }));
vi.mock("../estado", () => ({ usePreferencias: () => ({ prefs: {} }) }));
import { primeiroDia, diasDaCopia, horaDaCopia } from "./lembrarCopia";

const DIA = 86_400_000, agora = 1_800_000_000_000;
describe("lembrete da cópia de segurança", () => {
  it("convida uma vez por mês, contando da última cópia ou do último Agora não", () => {
    expect(horaDaCopia(null, null, agora)).toBe(true);
    expect(horaDaCopia(null, agora - 5 * DIA, agora)).toBe(false);
    expect(horaDaCopia(agora - 31 * DIA, null, agora)).toBe(true);
    expect(horaDaCopia(agora - 31 * DIA, agora - 2 * DIA, agora)).toBe(false);
    expect(horaDaCopia(agora - 29 * DIA, agora - 90 * DIA, agora)).toBe(false);
  });
  it("diz há quantos dias foi", () => {
    expect(diasDaCopia(null, agora)).toBeNull();
    expect(diasDaCopia(agora - 34.5 * DIA, agora)).toBe(34);
  });
});

it("no primeiro dia não convida para nada; no seguinte, sim", () => {
  const criado = new Date(2027, 0, 10, 23, 50).getTime();
  expect(primeiroDia({ recuperacaoPendente: true, copiaAdiada: criado }, new Date(2027, 0, 10, 23, 59))).toBe(true);
  expect(primeiroDia({ recuperacaoPendente: true, copiaAdiada: criado }, new Date(2027, 0, 11, 8, 0))).toBe(false);
  expect(primeiroDia({ recuperacaoPendente: false, copiaAdiada: criado }, new Date(2027, 0, 10, 23, 59))).toBe(false);
});
