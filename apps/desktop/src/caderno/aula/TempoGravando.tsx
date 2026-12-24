import { useEffect, useState } from "react";
import { relogio } from "./aulas";
import { useGravador } from "./gravador";

/** O tempo de gravação, contando (só ele se refaz a cada segundo). */
export function TempoGravando() {
  const g = useGravador();
  const [, bater] = useState(0);
  const correndo = g?.desde != null;
  useEffect(() => { if (!correndo) return; const id = setInterval(() => bater((n) => n + 1), 500); return () => clearInterval(id); }, [correndo]);
  return g ? <span className="aula-tempo">{relogio(g.corrido + (g.desde ? Date.now() - g.desde : 0))}</span> : null;
}
