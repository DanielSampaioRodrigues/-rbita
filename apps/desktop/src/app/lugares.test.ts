import { describe, expect, it } from "vitest";
import { api } from "../api";
import { lerCompromisso } from "./compromisso";
import { guardarEm, lugaresVisiveis, palpite } from "./lugares";

// Quinta-feira, 24 de dezembro de 2026, 14h20.
const AGORA = new Date(2026, 11, 24, 14, 20);
const ler = (t: string) => {
  const c = lerCompromisso(t, AGORA);
  if (!c) return null;
  const p = (n: number) => String(n).padStart(2, "0"), d = c.inicio;
  return `${c.titulo} | ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}${c.diaInteiro ? "" : ` ${p(d.getHours())}:${p(d.getMinutes())}`}`;
};

describe("ler um compromisso escrito", () => {
  it("dia e hora", () => {
    expect(ler("dentista amanhã às 15h")).toBe("Dentista | 2026-12-25 15:00");
    expect(ler("Consulta com a Dra. Helena terça 9h30")).toBe("Consulta com a Dra. Helena | 2026-12-29 09:30");
    expect(ler("reunião dia 12/1 às 3 da tarde")).toBe("Reunião | 2027-01-12 15:00");
    expect(ler("almoço com a Bia no sábado ao meio-dia")).toBe("Almoço com a Bia | 2026-12-26 12:00");
    expect(ler("prova 14 de janeiro 19:00")).toBe("Prova | 2027-01-14 19:00");
  });
  it("só o dia vira dia inteiro", () => {
    expect(ler("aniversário da mãe dia 30")).toBe("Aniversário da mãe | 2026-12-30");
    expect(ler("viagem daqui a 2 semanas")).toBe("Viagem | 2027-01-07");
    expect(ler("dentista segunda")).toBe("Dentista | 2026-12-28");
  });
  it("só a hora: hoje, ou amanhã se já passou", () => {
    expect(ler("buscar o Léo 18h")).toBe("Buscar o Léo | 2026-12-24 18:00");
    expect(ler("academia 7h")).toBe("Academia | 2026-12-25 07:00");
  });
  it("não vê compromisso onde não há", () => {
    for (const x of ["ler a segunda parte do livro", "ideia para a capa", "comprar 2 pães", "quinta edição do zine", "dia bonito", "31/02 não existe"]) expect(ler(x)).toBeNull();
  });
});

describe("palpite de onde guardar", () => {
  const p = (t: string, comprados: string[] = []) => palpite(t, AGORA, comprados);
  it("pelas palavras", () => {
    expect(p("comprar leite")).toBe("compras");
    expect(p("ovos, café")).toBe("compras");
    expect(p("dentista sexta 10h")).toBe("agenda");
    expect(p("dor de cabeça forte")).toBe("saude");
    expect(p("dormi 5h")).toBe("saude");
    expect(p("assistir Bacurau, indicação da Bia")).toBe("hobbies");
    expect(p("filme Aquarius")).toBe("hobbies");
    expect(p("ver o filme com a Bia sábado 20h")).toBe("agenda");
    expect(p("capa azul com um farol")).toBe("ideias");
    expect(p("lavar a louça")).toBe("inicio");
    expect(p("não esquecer de regar as plantas")).toBe("inicio");
    expect(p("Pagar a luz hoje")).toBe("inicio");
    expect(p("pagar a luz amanhã")).toBe("agenda");
    expect(p("ligar para a Bia às 15h")).toBe("agenda");
    expect(p("preciso comprar café")).toBe("compras");
    expect(p("levantamento de fontes")).toBe("ideias");
  });
  it("aprende com o que já foi comprado e deixa texto comprido em Ideias", () => {
    expect(p("tofu")).toBe("ideias");
    expect(p("Tofu", ["tofu"])).toBe("compras");
    expect(palpite("Yoga da manhã", AGORA, [], ["yoga da manha"])).toBe("inicio");
    expect(p("amanhã eu queria começar a pensar com calma em como organizar as fotos da viagem, uma pasta por cidade")).toBe("ideias");
  });
  it("lugar escondido não é oferecido, mas Ideias sempre é", () => {
    expect(lugaresVisiveis(["compras", "ideias"])).toEqual(["ideias", "inicio", "agenda", "saude", "hobbies"]);
  });
  it("guarda no lugar certo e diz onde ficou", async () => {
    expect(await guardarEm("agenda", "dentista amanhã às 15h", AGORA)).toContain("sexta-feira, 25 de dezembro, às 15:00");
    const de = new Date(2026, 11, 25).getTime();
    expect((await api.listarEventos(de, de + 86_400_000)).some((e) => e.titulo === "Dentista" && !e.diaInteiro)).toBe(true);
    expect(await guardarEm("hobbies", "disco Transa")).toContain("Transa");
    expect((await api.listarFichas<{ especie: string }>("obra")).find((o) => o.titulo === "Transa")?.dados.especie).toBe("disco");
    await guardarEm("saude", "dormi mal");
    expect((await api.listarRegistrosSaude(0, Date.now() + 1000)).some((r) => r.tipo === "sono" && r.nota === "dormi mal")).toBe(true);
    expect(await guardarEm("inicio", "Pagar a luz hoje", AGORA)).toBe("Pagar a luz: na lista do Hoje.");
    expect((await api.listarFichas("fazer")).map((f) => [f.titulo, f.estado])).toEqual([["Pagar a luz", "aberta"]]);
    await guardarEm("compras", "comprar leite");
    expect((await api.listarFichas("compra")).some((c) => c.titulo === "Leite")).toBe(true);
  });
});
