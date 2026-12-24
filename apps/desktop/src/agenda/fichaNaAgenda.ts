// Um exame, uma vacina ou um cuidado do pet com data marcada vira também um compromisso na
// Agenda. A ficha guarda o id do compromisso (`eventoId`): mudar a data aqui muda lá, e quem
// arrasta o compromisso na Agenda muda a data aqui.
import { api, type Evento, type Ficha } from "../api";
import { chaveDia, deChave, somarDias } from "./datas";

export interface ComAgenda { data: string; hora: string; eventoId?: string | null }

const DIA = 86_400_000;
/** Até onde procurar os compromissos das fichas (dias para trás e para a frente). */
const ATRAS = 60, FRENTE = 800;

const lerEventos = (hoje: Date) => api.listarEventos(hoje.getTime() - ATRAS * DIA, hoje.getTime() + FRENTE * DIA);

/** Deixa o compromisso igual à ficha e devolve o id dele. Sem `c` (ou sem data), tira da Agenda. */
export async function porNaAgenda(eventoId: string | null | undefined, c: { titulo: string; data: string; hora: string; notas: string; todoDia?: boolean; minutos?: number } | null): Promise<string | null> {
  if (!c?.data) {
    if (eventoId) await api.excluirEvento(eventoId).catch(() => {});
    return null;
  }
  const antigo = eventoId ? (await lerEventos(new Date())).find((e) => e.id === eventoId) : undefined;
  const dia = deChave(c.data);
  const [h, m] = c.hora.split(":").map(Number);
  const inicio = c.hora ? new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m) : dia;
  // Dia inteiro não leva fim, como no resto da Agenda (com fim, apareceria também no dia seguinte).
  const fim = c.hora ? inicio.getTime() + (c.minutos ?? 60) * 60_000 : null;
  const evento: Evento = {
    id: antigo?.id ?? "", titulo: c.titulo, inicio: inicio.getTime(), fim, diaInteiro: !c.hora,
    repeticao: c.todoDia ? { frequencia: "diaria", dias: [], ate: null } : null, modelo: false, notas: c.notas, excecoes: antigo?.excecoes ?? [], cor: antigo?.cor ?? null,
  };
  return (await api.salvarEvento(evento)).id;
}

const horaDe = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** As fichas que ficaram diferentes da Agenda: o compromisso mudou de dia ou de hora, ou foi apagado lá. */
export function diferencas<D extends ComAgenda>(fichas: Ficha<D>[], eventos: Evento[], hoje: Date): Ficha<D>[] {
  const de = chaveDia(somarDias(hoje, -ATRAS)), ate = chaveDia(somarDias(hoje, FRENTE - 1));
  return fichas.flatMap((f) => {
    const { eventoId, data, hora } = f.dados;
    if (!eventoId || !data || data <= de || data >= ate) return [];
    const e = eventos.find((x) => x.id === eventoId);
    if (!e) return [{ ...f, dados: { ...f.dados, eventoId: null } }];
    const d = new Date(e.inicio), novaData = chaveDia(d), novaHora = e.diaInteiro ? "" : horaDe(d);
    return novaData === data && novaHora === hora ? [] : [{ ...f, dados: { ...f.dados, data: novaData, hora: novaHora } }];
  });
}

/** Traz para as fichas o que mudou na Agenda. Devolve quantas mudaram. */
export async function acertarComAgenda<D extends ComAgenda>(fichas: Ficha<D>[]): Promise<number> {
  if (!fichas.some((f) => f.dados.eventoId)) return 0;
  const hoje = new Date();
  const mudaram = diferencas(fichas, await lerEventos(hoje), hoje);
  for (const f of mudaram) await api.salvarFicha(f);
  return mudaram.length;
}
