import type { ReactNode } from "react";
import { CORES_ETIQUETA } from "../api";
import { arco, ponto, type Faixa } from "./anel";

/** A noite no anel: das 23h às 7h, pontilhada. É só uma referência de horário, não um controle de sono. */
export const NOITE = { de: 23, ate: 7 };

const C = 200, R = 150;
const n = (v: number) => v.toFixed(1);
export const corDaFaixa = (f: Faixa) => (f.cor && (CORES_ETIQUETA as readonly string[]).includes(f.cor) ? `var(--etq-${f.cor})` : "var(--cor-evento)");

/**
 * O dia inteiro num anel de 24 horas. O sol marca a hora de agora; os compromissos são arcos;
 * o trecho do dia que já passou fica num tom claro. Parado: só muda quando o relógio anda.
 */
export function AnelDoDia({ faixas, agora, rotulo, viva, aoApontar, children }: {
  faixas: Faixa[]; agora: number; rotulo: string;
  /** Id da faixa em destaque (a pessoa passou o dedo ou o mouse na linha dela). */
  viva?: string | null; aoApontar?: (id: string | null) => void; children: ReactNode;
}) {
  const sol = ponto(agora, R, C);
  return (
    <div className="anel">
      <svg viewBox="0 0 400 400" role="img" aria-label={rotulo}>
        <circle className="a-base" cx={C} cy={C} r={R} />
        <path className="a-noite" d={arco(NOITE.de, NOITE.ate, R, C)} />
        {agora > NOITE.ate && <path className="a-passou" d={arco(NOITE.ate, Math.min(agora, 23.99), R, C)} />}
        {Array.from({ length: 24 }, (_, h) => {
          const a = ponto(h, 166, C), b = ponto(h, h % 6 === 0 ? 175 : 170, C);
          return <line key={h} className="a-marca" x1={n(a[0])} y1={n(a[1])} x2={n(b[0])} y2={n(b[1])} />;
        })}
        {[12, 18, 0, 6].map((h) => { const p = ponto(h, 192, C); return <text key={h} className="a-rotulo" x={n(p[0])} y={n(p[1])}>{h}h</text>; })}
        {faixas.map((f) => (
          <path key={f.id} className={viva === f.id ? "a-evento viva" : "a-evento"} style={{ stroke: corDaFaixa(f) }} d={arco(f.ini, f.fim, R, C)}
            onPointerEnter={() => aoApontar?.(f.id)} onPointerLeave={() => aoApontar?.(null)}>
            <title>{f.titulo}</title>
          </path>
        ))}
        <circle className="a-halo" cx={n(sol[0])} cy={n(sol[1])} r="21" />
        <circle className="a-sol" cx={n(sol[0])} cy={n(sol[1])} r="11.5" />
      </svg>
      <div className="anel-centro">{children}</div>
    </div>
  );
}

/** Anel pequeno de um dia (na semana da Agenda): só os arcos, para ver de relance se o dia está cheio. */
export function AnelMini({ faixas }: { faixas: Faixa[] }) {
  return (
    <svg className="anel-mini" viewBox="0 0 58 58" aria-hidden="true">
      <circle cx="29" cy="29" r="22" />
      {faixas.map((f) => <path key={f.id} style={{ stroke: corDaFaixa(f) }} d={arco(f.ini, Math.max(f.fim, f.ini + 0.9), 22, 29)} />)}
    </svg>
  );
}
