import { useEffect, useState } from "react";
import { chaveDia, inicioDoDia, somarDias } from "../agenda/datas";
import { api, type RegistroEnergia } from "../api";
import { useMudancas } from "../dados";
import { textos } from "../textos/pt-BR";

const t = textos.energia;
const fmtHora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const fmtDia = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric" });
const fmtSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
const fmtDiaLongo = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

/** A energia dos últimos 14 dias; tocar num dia mostra os horários. Fica no Histórico da Saúde. */
export function HistoricoEnergia() {
  const [registros, setRegistros] = useState<RegistroEnergia[]>([]);
  const mudancas = useMudancas();
  const hoje = inicioDoDia(new Date());
  const dias = Array.from({ length: 14 }, (_, i) => somarDias(hoje, i - 13));
  useEffect(() => {
    api.listarEnergia(dias[0].getTime(), somarDias(hoje, 1).getTime()).then(setRegistros, () => setRegistros([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudancas]);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const mediaDo = (d: Date) => {
    const doDia = registros.filter((r) => chaveDia(new Date(r.momento)) === chaveDia(d));
    return doDia.length ? doDia.reduce((s, r) => s + r.nivel, 0) / doDia.length : null;
  };
  const registrosDoDia = (chave: string) => registros.filter((r) => chaveDia(new Date(r.momento)) === chave).sort((a, b) => a.momento - b.momento);

  return (
    <section className="bloco" aria-labelledby="historico-energia">
      <h2 id="historico-energia">{t.historico}</h2>
      <p className="campo-ajuda">{t.historicoExplicacao}</p>
      <ol className="grafico-energia">
        {dias.map((d) => {
          const media = mediaDo(d);
          const chave = chaveDia(d);
          const nome = media == null ? t.semRegistro : t.niveis[Math.round(media) - 1];
          return (
            <li key={chave}>
              <button
                type="button"
                className={`grafico-dia-botao${diaAberto === chave ? " aberto" : ""}`}
                aria-label={`${fmtDia.format(d)}: ${nome}`}
                aria-expanded={diaAberto === chave}
                disabled={media == null}
                onClick={() => setDiaAberto((a) => (a === chave ? null : chave))}
              >
                <span className="grafico-coluna" aria-hidden="true">
                  {media != null && <span className="grafico-barra" style={{ height: `${(media / 5) * 100}%` }} />}
                </span>
                <span className="grafico-dia" aria-hidden="true">
                  <span className="grafico-semana">
                    {fmtSemana.format(d).charAt(0)}
                    <span>{fmtSemana.format(d).slice(1, 3)}</span>
                  </span>
                  {d.getDate()}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {diaAberto && (
        <div className="energia-detalhe">
          <h3 className="pequeno">{fmtDiaLongo.format(inicioDoDia(new Date(`${diaAberto}T00:00`)))}</h3>
          <ul className="lista-simples sem-marcador energia-horarios">
            {registrosDoDia(diaAberto).map((r) => (
              <li key={r.id}>
                <strong>{fmtHora.format(r.momento)}</strong> — {t.niveis[r.nivel - 1]}
                {r.nota ? <span className="texto-suave"> · {r.nota}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
