import { useMemo } from "react";
import { pedacos } from "./folha";

const TAG = { h1: "h3", h2: "h4", h3: "h5", p: "p", li: "li" } as const;

/** A folha como ela vai sair, para conferir antes de guardar ou copiar. */
export function PreviaFolha({ texto, rotulo }: { texto: string; rotulo: string }) {
  const lista = useMemo(() => pedacos(texto), [texto]);
  return (
    <div className="previa-folha" role="region" aria-label={rotulo} tabIndex={0}>
      {lista.map((p, i) => {
        const Tag = TAG[p.tag];
        return <Tag key={i} className={`folha-${p.tag}`}>{p.partes.map((x, j) => (x.forte ? <strong key={j}>{x.texto}</strong> : x.texto))}</Tag>;
      })}
    </div>
  );
}
