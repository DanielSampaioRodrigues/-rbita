import { describe, expect, it } from "vitest";
import { cuidadosDe, fizEm, idade, jaForam, oQueVem, proximaVez, remediosDeTodoDia, sugestoes, textoDoCartao, type Cuidado, type Pet, type Repete, type Vem } from "./contas";

const vem = (titulo: string, data: string, repete: Repete = "nao", x: Partial<Vem> = {}, hora = ""): Vem =>
  ({ id: titulo, tipo: "pet_vem", titulo, notas: "", estado: "", paiId: "mel", criadoEm: 0, alteradoEm: 0, dados: { data, hora, repete, eventoId: null }, ...x });
const cuidado = (titulo: string, criadoEm = 0, paiId = "mel"): Cuidado => ({ id: titulo, tipo: "pet_cuidado", titulo, notas: "", estado: "", paiId, criadoEm, alteradoEm: 0, dados: { vezes: [] } });
const mel: Pet = { id: "mel", tipo: "pet", titulo: "Mel", notas: "", estado: "", paiId: null, criadoEm: 0, alteradoEm: 0, dados: { especie: "gato", nasceu: "2022-06-10" } };

describe("pets", () => {
  it("diz a idade em anos ou meses", () => {
    expect(idade("2022-06-10", "2026-12-24")).toBe("4 anos");
    expect(idade("2025-12-24", "2026-12-24")).toBe("1 ano");
    expect(idade("2025-12-25", "2026-12-24")).toBe("11 meses");
    expect(idade("2026-12-01", "2026-12-24")).toBe("menos de 1 mês");
    expect(idade("", "2026-12-24")).toBe("");
    expect(idade("2027-01-01", "2026-12-24")).toBe("");
  });
  it("calcula a próxima vez sem pular mês curto", () => {
    expect(proximaVez("2027-01-31", "mensal")).toBe("2027-02-28");
    expect(proximaVez("2026-11-30", "trimestral")).toBe("2027-02-28");
    expect(proximaVez("2028-02-29", "anual")).toBe("2029-02-28");
    expect(proximaVez("2026-12-24", "nao")).toBeNull();
    expect(proximaVez("2026-12-24", "diaria")).toBeNull();
  });
  it("põe o remédio de todo dia primeiro e o resto por data; o que já foi sai da lista", () => {
    const vs = [vem("V10", "2027-03-03"), vem("Consulta", "2027-01-20"), vem("Coração", "2026-11-01", "diaria", {}, "20:00"), vem("Colírio", "2026-12-01", "diaria", {}, "08:00"), vem("Gripe", "2026-05-01", "anual", { estado: "feito" }), vem("Raiva", "2025-05-01", "nao", { estado: "feito" }), vem("Outro", "2026-12-25", "nao", { paiId: "bento" })];
    expect(oQueVem(vs, "mel").map((v) => v.titulo)).toEqual(["Colírio", "Coração", "Consulta", "V10"]);
    expect(oQueVem(vs, null).map((v) => v.titulo)).toContain("Outro");
    expect(jaForam(vs, "mel").map((v) => v.titulo)).toEqual(["Gripe", "Raiva"]);
    expect(remediosDeTodoDia(vs, "mel")).toBe("Colírio, às 08:00\nCoração, às 20:00");
  });
  it("sugere só o que ainda não acompanha, e anota um dia uma vez só", () => {
    const cs = [cuidado("vermifugo", 2), cuidado("Trocar a areia", 1), cuidado("Banho", 0, "bento")];
    expect(cuidadosDe(cs, "mel").map((c) => c.titulo)).toEqual(["Trocar a areia", "vermifugo"]);
    expect(sugestoes("gato", cuidadosDe(cs, "mel"))).toEqual(["Escovar o pelo", "Cortar as unhas", "Antipulgas"]);
    expect(fizEm(["2026-12-24", "2026-12-20"], "2026-12-24")).toEqual(["2026-12-24", "2026-12-20"]);
    expect(fizEm(["2026-12-20"], "2026-12-24")).toEqual(["2026-12-24", "2026-12-20"]);
  });
  it("monta o cartão só com o que foi preenchido", () => {
    expect(textoDoCartao(mel, { comida: "Ração, 60 g\n- às 8h e às 19h", vet: "  ", gosta: "Caixa de papelão" }, "2026-12-24"))
      .toBe("# Mel\nGato, 4 anos\n\n## Comida\nRação, 60 g\nàs 8h e às 19h\n\n## Do que gosta e do que tem medo\nCaixa de papelão");
  });
});
