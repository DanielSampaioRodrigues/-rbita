import type { CSSProperties, ReactNode } from "react";

/**
 * Anel fino do desenho leve: mostra "quanto" (0 a 1) num arco, com um texto curto no meio.
 * É só desenho (aria-hidden): quem usa escreve o mesmo valor em texto ao lado.
 */
export function AnelFino({ valor, cor, grande, children }: { valor: number | null; cor?: string; grande?: boolean; children?: ReactNode }) {
  const v = valor == null || !Number.isFinite(valor) ? 0 : Math.max(0, Math.min(1, valor));
  return (
    <span className={grande ? "anel-fino g" : "anel-fino"} style={cor ? ({ "--cor": cor } as CSSProperties) : undefined} aria-hidden="true">
      <svg viewBox="0 0 44 44" focusable="false">
        <circle className="anel-fino-base" cx="22" cy="22" r="18" />
        {v > 0 && <circle className="anel-fino-arco" cx="22" cy="22" r="18" pathLength={100} strokeDasharray={`${v * 100} 100`} transform="rotate(-90 22 22)" />}
      </svg>
      {children != null && <span className="anel-fino-texto">{children}</span>}
    </span>
  );
}
