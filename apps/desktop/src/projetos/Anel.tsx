/**
 * Anel pequeno: quanto de um total já foi (tarefas feitas, projetos tocando).
 * É só desenho; o texto com os números fica sempre escrito ao lado.
 */
export function AnelProgresso({ feito, total, numero, grande }: { feito: number; total: number; numero?: number | string; grande?: boolean }) {
  const r = 22;
  const volta = 2 * Math.PI * r;
  const parte = total > 0 ? Math.min(1, Math.max(0, feito / total)) : 0;
  return (
    <span className={grande ? "pj-anel g" : "pj-anel"} aria-hidden="true">
      <svg viewBox="0 0 58 58">
        <circle className="pj-anel-base" cx="29" cy="29" r={r} />
        {parte > 0 && <circle className="pj-anel-feito" cx="29" cy="29" r={r} strokeDasharray={`${(volta * parte).toFixed(1)} ${volta.toFixed(1)}`} transform="rotate(-90 29 29)" />}
      </svg>
      {numero !== undefined && <span className="pj-anel-numero">{numero}</span>}
    </span>
  );
}
