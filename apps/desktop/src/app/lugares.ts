// O campo do alto guarda em vários lugares. O palpite usa só palavras (sem IA, sem internet)
// e a pessoa vê e troca antes de guardar.
import { api, type TipoRegistroSaude } from "../api";
import { porNaLista } from "../compras/lista";
import { lerObra, obraNova } from "../lazer/listaObras";
import { maiuscula, semAcento } from "../fichas";
import { porParaFazer } from "../hoje/listaFazer";
import type { SecaoMenu } from "../preferencias";
import { textos } from "../textos/pt-BR";
import { lerCompromisso } from "./compromisso";

const t = textos.guardar;

export const LUGARES = ["ideias", "inicio", "compras", "agenda", "saude", "hobbies"] as const;
export type LugarDeGuardar = (typeof LUGARES)[number];

const COMPRAR = /^(preciso )?(comprar|compra) /;
const PRODUTOS = /^(\d+ )?(leite|pao|paes|ovos?|arroz|feijao|cafe|acucar|sal|oleo|azeite|manteiga|queijo|presunto|macarrao|farinha|frutas?|verduras?|banana|maca|tomate|cebola|alho|batata|carne|frango|sabao|detergente|amaciante|papel higienico|shampoo|condicionador|sabonete|pasta de dente|racao|areia)( |$|,)/;
/** Jeito de quem anota uma tarefa: um lembrete ("não esquecer de...") ou o verbo do que vai fazer. */
const FAZER = /^(preciso|tenho (que|de)|nao (posso )?esquecer( de)?|lembrar( de)?|fazer|terminar|ligar|telefonar|mandar|enviar|responder|pagar|lavar|limpar|varrer|arrumar|guardar|estender|passar|cozinhar|regar|marcar|remarcar|cancelar|entregar|devolver|buscar|levar|resolver|imprimir|assinar|renovar|trocar|consertar|tirar o lixo) /;
const SONO = /(^| )(dormi|sono|insonia|acordei|cochilei)( |$|,)/;
const SINTOMA = /(^| )(dor|dores|enjoo|nausea|tontura|colica|enxaqueca|febre|ansios[oa]|ansiedade|cansad[oa]|cansaco|exaust[oa]|azia|falta de ar|tremor)( |$|,)/;

/** Onde o texto provavelmente mora. Texto comprido é sempre uma ideia: quem escreve muito está pensando. */
export function palpite(texto: string, agora: Date, jaComprados: string[] = [], jaFeitos: string[] = []): LugarDeGuardar {
  const q = semAcento(texto);
  if (q.length > 90) return "ideias";
  if (COMPRAR.test(q)) return "compras";
  if (lerObra(texto) && !lerCompromisso(texto, agora)) return "hobbies";
  if (SONO.test(q) || (SINTOMA.test(q) && !lerCompromisso(texto, agora))) return "saude";
  // "Lavar a louça hoje" é coisa para fazer; "pagar a luz amanhã" e "ligar às 15h" têm lugar certo na Agenda.
  if (jaFeitos.includes(q) || (FAZER.test(q) && !temHoraOuOutroDia(texto, agora))) return "inicio";
  if (lerCompromisso(texto, agora)) return "agenda";
  if (PRODUTOS.test(q) || jaComprados.includes(q)) return "compras";
  return "ideias";
}

function temHoraOuOutroDia(texto: string, agora: Date): boolean {
  const c = lerCompromisso(texto, agora);
  return !!c && (!c.diaInteiro || c.inicio.toDateString() !== agora.toDateString());
}

const fmtDia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

/** Guarda e devolve a frase que diz onde ficou. */
export async function guardarEm(lugar: LugarDeGuardar, texto: string, agora = new Date()): Promise<string> {
  const v = texto.trim();
  if (lugar === "compras") {
    const r = await porNaLista(v);
    return r.postos.length ? textos.compras.postos(r.postos) : textos.compras.jaEsta(r.jaEstavam);
  }
  if (lugar === "inicio") {
    // "Hoje" já é a lista: a palavra não precisa ir junto.
    const c = v.includes("\n") || temHoraOuOutroDia(v, agora) ? null : lerCompromisso(v, agora);
    const r = await porParaFazer(c?.titulo ?? v);
    return r.postas.length > 1 ? textos.fazer.postas(r.postas.length) : r.postas.length ? textos.fazer.posta(r.postas[0]) : textos.fazer.jaEsta(r.jaEstavam[0] ?? v);
  }
  if (lugar === "agenda") {
    // Sem dia nem hora no texto, entra hoje, de dia inteiro, e o recado diz isso.
    const c = lerCompromisso(v, agora) ?? { titulo: maiuscula(v), inicio: new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()), diaInteiro: true };
    await api.salvarEvento({ id: "", titulo: c.titulo, inicio: c.inicio.getTime(), fim: c.diaInteiro ? null : c.inicio.getTime() + 3_600_000, diaInteiro: c.diaInteiro, repeticao: null, modelo: false, notas: "", excecoes: [], cor: null });
    const hora = c.diaInteiro ? null : `${String(c.inicio.getHours()).padStart(2, "0")}:${String(c.inicio.getMinutes()).padStart(2, "0")}`;
    return t.naAgenda(c.titulo, fmtDia.format(c.inicio), hora);
  }
  if (lugar === "saude") {
    const tipo: TipoRegistroSaude = SONO.test(semAcento(v)) ? "sono" : "sintoma";
    await api.registrarSaude(tipo, null, v);
    return t.naSaude(tipo === "sono");
  }
  if (lugar === "hobbies") {
    // Sem dizer o que é, entra como filme: dá para trocar com um toque na capa.
    const o = lerObra(v) ?? { titulo: maiuscula(v), especie: "filme" as const, indicou: "" };
    await api.salvarFicha(obraNova(o.especie, o.titulo, { indicou: o.indicou }));
    return t.noLazer(o.titulo, textos.lazer.especies[o.especie]);
  }
  await api.criarIdeia(v);
  return textos.moldura.guardado;
}

/** Os lugares oferecidos: os que a pessoa não escondeu. Ideias fica sempre, para nada se perder. */
export const lugaresVisiveis = (ocultos: SecaoMenu[]) => LUGARES.filter((l) => l === "ideias" || !ocultos.includes(l));
