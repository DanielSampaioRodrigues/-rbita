import { describe, expect, it } from "vitest";
import { escoposPara, ESCOPO_DRIVE, ESCOPO_TAREFAS, ESCOPO_TURMAS } from "./google";

// O Google trata o Classroom como sensível (limite de pessoas e tela de aviso):
// quem só quer o Drive não pode receber esse pedido junto.
describe("permissões do Google, uma de cada vez", () => {
  it("o Drive não pede o Classroom", () => {
    expect(escoposPara("drive").split(" ")).toEqual(["openid", "email", ESCOPO_DRIVE]);
  });
  it("o Classroom pede as turmas, as tarefas e o Drive, que guarda o trabalho", () => {
    expect(escoposPara("classroom").split(" ")).toEqual(["openid", "email", ESCOPO_DRIVE, ESCOPO_TURMAS, ESCOPO_TAREFAS]);
  });
  it("renovar mantém o que a pessoa já tinha dado e ignora o que não é dos conectores", () => {
    const antes = `https://www.googleapis.com/auth/userinfo.email ${ESCOPO_TAREFAS} ${ESCOPO_TURMAS} openid`;
    expect(escoposPara("drive", antes)).toBe(escoposPara("classroom"));
  });
});
