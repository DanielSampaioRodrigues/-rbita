// O campo do alto guarda em vários lugares. O palpite usa só palavras (sem IA, sem internet)
// e a pessoa vê e troca antes de guardar.
import { somarDias } from "../agenda/datas";
import { api, type TipoRegistroSaude } from "../api";
import { porNaLista } from "../compras/lista";
import { maiuscula, semAcento } from "../fichas";
import type { SecaoMenu } from "../preferencias";
import { textos } from "../textos/pt-BR";
import { lerCompromisso } from "./compromisso";

const t = textos.guardar;

export const LUGARES = ["ideias", "compras", "agenda", "saude"] as const;
export type LugarDeGuardar = (typeof LUGARES)[number];

const COMPRAR = /^(preciso )?(comprar|compra) /;
const PRODUTOS = /^(\d+ )?(leite|pao|paes|ovos?|arroz|feijao|cafe|acucar|sal|oleo|azeite|manteiga|queijo|presunto|macarrao|farinha|frutas?|verduras?|banana|maca|tomate|cebola|alho|batata|carne|frango|sabao|detergente|amaciante|papel higienico|shampoo|condicionador|sabonete|pasta de dente|racao|areia)( |$|,)/;
const SONO = /(^| )(dormi|sono|insonia|acordei|cochilei)( |$|,)/;
const SINTOMA = /(^| )(dor|dores|enjoo|nausea|tontura|colica|enxaqueca|febre|ansios[oa]|ansiedade|cansad[oa]|cansaco|exaust[oa]|azia|falta de ar|tremor)( |$|,)/;

/** Onde o texto provavelmente mora. Texto comprido é sempre uma ideia: quem escreve muito está pensando. */
export function palpite(texto: string, agora: Date, jaComprados: string[] = []): LugarDeGuardar {
  const q = semAcento(texto);
  if (q.length > 90) return "ideias";
  if (COMPRAR.test(q)) return "compras";
  if (SONO.test(q) || (SINTOMA.test(q) && !lerCompromisso(texto, agora))) return "saude";
  if (lerCompromisso(texto, agora)) return "agenda";
  if (PRODUTOS.test(q) || jaComprados.includes(q)) return "compras";
  return "ideias";
}

const fmtDia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

/** Guarda e devolve a frase que diz onde ficou. */
export async function guardarEm(lugar: LugarDeGuardar, texto: string, agora = new Date()): Promise<string> {
  const v = texto.trim();
  if (lugar === "compras") {
    const r = await porNaLista(v);
    return r.postos.length ? textos.compras.postos(r.postos) : textos.compras.jaEsta(r.jaEstavam);
  }
  if (lugar === "agenda") {
    // Sem dia nem hora no texto, entra hoje, de dia inteiro, e o recado diz isso.
    const c = lerCompromisso(v, agora) ?? { titulo: maiuscula(v), inicio: new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()), diaInteiro: true };
    const fim = c.diaInteiro ? somarDias(c.inicio, 1) : new Date(c.inicio.getTime() + 3_600_000);
    await api.salvarEvento({ id: "", titulo: c.titulo, inicio: c.inicio.getTime(), fim: fim.getTime(), diaInteiro: c.diaInteiro, repeticao: null, modelo: false, notas: "", excecoes: [], cor: null });
    const hora = c.diaInteiro ? null : `${String(c.inicio.getHours()).padStart(2, "0")}:${String(c.inicio.getMinutes()).padStart(2, "0")}`;
    return t.naAgenda(c.titulo, fmtDia.format(c.inicio), hora);
  }
  if (lugar === "saude") {
    const tipo: TipoRegistroSaude = SONO.test(semAcento(v)) ? "sono" : "sintoma";
    await api.registrarSaude(tipo, null, v);
    return t.naSaude(tipo === "sono");
  }
  await api.criarIdeia(v);
  return textos.moldura.guardado;
}

/** Os lugares oferecidos: os que a pessoa não escondeu. Ideias fica sempre, para nada se perder. */
export const lugaresVisiveis = (ocultos: SecaoMenu[]) => LUGARES.filter((l) => l === "ideias" || !ocultos.includes(l));
