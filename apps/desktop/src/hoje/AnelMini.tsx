import { CORES_ETIQUETA } from "../api";
import { arco, type Faixa } from "./anel";

const corDaFaixa = (f: Faixa) => (f.cor && (CORES_ETIQUETA as readonly string[]).includes(f.cor) ? `var(--etq-${f.cor})` : "var(--cor-evento)");

/** Anel pequeno de um dia (na semana da Agenda): só os arcos, para ver de relance se o dia está cheio. */
export function AnelMini({ faixas }: { faixas: Faixa[] }) {
  return (
    <svg className="anel-mini" viewBox="0 0 58 58" aria-hidden="true">
      <circle cx="29" cy="29" r="24" />
      {faixas.map((f) => <path key={f.id} style={{ stroke: corDaFaixa(f) }} d={arco(f.ini, Math.max(f.fim, f.ini + 0.9), 24, 29)} />)}
    </svg>
  );
}
