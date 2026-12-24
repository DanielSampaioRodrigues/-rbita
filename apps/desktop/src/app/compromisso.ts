// Lê "dentista amanhã às 15h" como um compromisso, sem IA: só palavras de dia e de hora.
// Sem dia nem hora claros, devolve null (o texto não é um compromisso).
import { inicioDoDia, somarDias } from "../agenda/datas";
import { maiuscula } from "../fichas";

export interface Compromisso { titulo: string; inicio: Date; diaInteiro: boolean }

const SEMANA: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, terça: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, sábado: 6 };
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
// Palavra inteira, com acentos valendo como letra (o \b do JavaScript não entende "amanhã").
const A = "(?<![\\p{L}\\d])", Z = "(?![\\p{L}\\d])";
const re = (corpo: string) => new RegExp(`${A}(?:${corpo})${Z}`, "iu");

const HORA = re("(?:às|as|a partir das|das)?\\s*(\\d{1,2})\\s*(?:h|horas?)\\s*(\\d{2})?(?:\\s*(?:da|de)\\s*(manhã|tarde|noite))?");
const HORA_PONTOS = re("(?:às|as)?\\s*(\\d{1,2}):(\\d{2})");
const HORA_AS = re("às\\s+(\\d{1,2})(?:\\s+da\\s+(manhã|tarde|noite))?");
const MEIO_DIA = re("(?:ao\\s+)?meio[- ]dia");

/** Tira do texto o pedaço encontrado. */
const sem = (texto: string, m: RegExpMatchArray) => `${texto.slice(0, m.index)} ${texto.slice(m.index! + m[0].length)}`;

function lerHora(texto: string): { h: number; min: number; resto: string } | null {
  const meio = texto.match(MEIO_DIA);
  if (meio) return { h: 12, min: 0, resto: sem(texto, meio) };
  const pontos = texto.match(HORA_PONTOS), comH = texto.match(HORA), comAs = texto.match(HORA_AS);
  const m = pontos ?? comH ?? comAs;
  if (!m) return null;
  let h = Number(m[1]);
  const min = m === comAs ? 0 : Number(m[2] ?? 0);
  const parte = (m === comH ? m[3] : m === comAs ? m[2] : undefined)?.toLowerCase();
  if ((parte === "tarde" || parte === "noite") && h < 12) h += 12;
  return h < 24 && min < 60 ? { h, min, resto: sem(texto, m) } : null;
}

function lerDia(texto: string, hoje: Date, temHora: boolean): { dia: Date; resto: string } | null {
  let m = texto.match(re("depois de amanhã"));
  if (m) return { dia: somarDias(hoje, 2), resto: sem(texto, m) };
  m = texto.match(re("amanhã(?:\\s+de\\s+manhã|\\s+à\\s+(?:tarde|noite))?"));
  if (m) return { dia: somarDias(hoje, 1), resto: sem(texto, m) };
  m = texto.match(re("daqui a (\\d{1,3}) (dias?|semanas?)"));
  if (m) return { dia: somarDias(hoje, Number(m[1]) * (/^s/i.test(m[2]) ? 7 : 1)), resto: sem(texto, m) };
  // Datas: 12/1, 12/01/2027, dia 12, 12 de janeiro. O que já passou vai para o ano (ou mês) seguinte.
  m = texto.match(re("(?:no\\s+)?(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?")) ?? texto.match(re(`(?:no\\s+)?(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${MESES.join("|")})(?:\\s+de\\s+(\\d{4}))?`));
  if (m) {
    const mes = /^\d/.test(m[2]) ? Number(m[2]) - 1 : MESES.indexOf(m[2].toLowerCase());
    let ano = m[3] ? Number(m[3]) : hoje.getFullYear();
    if (ano < 100) ano += 2000;
    let d = new Date(ano, mes, Number(m[1]));
    if (d.getMonth() !== mes) return null;
    if (!m[3] && d < hoje) d = new Date(ano + 1, mes, Number(m[1]));
    return { dia: d, resto: sem(texto, m) };
  }
  m = texto.match(re("(?:no\\s+)?dia\\s+(\\d{1,2})"));
  if (m) {
    const n = Number(m[1]);
    let d = new Date(hoje.getFullYear(), hoje.getMonth(), n);
    if (d < hoje) d = new Date(hoje.getFullYear(), hoje.getMonth() + 1, n);
    return d.getDate() === n ? { dia: d, resto: sem(texto, m) } : null;
  }
  // Dia da semana. "Segunda" sozinha pode ser outra coisa ("a segunda parte"): só vale com "na",
  // "próxima", "-feira", uma hora junto ou no fim da frase.
  m = texto.match(re("(?:(?:n[ao]|nest[ae]|est[ae]|próxim[ao]|n[ao]\\s+próxim[ao])\\s+)?(domingo|segunda|terça|terca|quarta|quinta|sexta|sábado|sabado)(?:-feira|\\s+feira)?(?:\\s+(?:de\\s+manhã|à\\s+(?:tarde|noite)))?"));
  if (m) {
    const nome = m[1].toLowerCase(), claro = /^(domingo|s[áa]bado)$/.test(nome) || m[0].toLowerCase().trim() !== nome || temHora || !texto.slice(m.index! + m[0].length).trim();
    if (claro) {
      const falta = (SEMANA[nome] - hoje.getDay() + 7) % 7 || 7;
      return { dia: somarDias(hoje, falta), resto: sem(texto, m) };
    }
  }
  m = texto.match(re("hoje(?:\\s+(?:de\\s+manhã|à\\s+(?:tarde|noite)))?"));
  if (m) return { dia: hoje, resto: sem(texto, m) };
  return null;
}

/** O que sobra do texto, sem as palavras de dia e hora, vira o nome do compromisso. */
const limpar = (s: string) => maiuscula(s.replace(/\s+/g, " ").replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "").replace(/\s+(?:às|as|em|no|na|dia|de|para|pra|a|à)$/i, "").replace(/\s+,/g, ",").trim());

export function lerCompromisso(texto: string, agora: Date): Compromisso | null {
  const hora = lerHora(texto);
  const hoje = inicioDoDia(agora);
  const data = lerDia(hora?.resto ?? texto, hoje, !!hora);
  if (!hora && !data) return null;
  let dia = data?.dia ?? hoje;
  if (hora) {
    let inicio = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora.h, hora.min);
    // Só a hora, e ela já passou hoje: é de amanhã.
    if (!data && inicio <= agora) { dia = somarDias(dia, 1); inicio = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora.h, hora.min); }
    return { titulo: limpar(data?.resto ?? hora.resto) || maiuscula(texto.trim()), inicio, diaInteiro: false };
  }
  return { titulo: limpar(data!.resto) || maiuscula(texto.trim()), inicio: dia, diaInteiro: true };
}
