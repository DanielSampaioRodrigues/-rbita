import { useMemo, type ReactNode } from "react";
import { pedacos } from "./folha";

const TAG = { h1: "h3", h2: "h4", h3: "h5", p: "p", li: "li" } as const;

/** A folha como ela vai sair, para conferir antes de guardar ou copiar. */
export function PreviaFolha({ texto, rotulo }: { texto: string; rotulo: string }) {
  const lista = useMemo(() => pedacos(texto), [texto]);
  const saida: ReactNode[] = [];
  for (let i = 0; i < lista.length; i++) {
    const um = (k: number) => {
      const Tag = TAG[lista[k].tag];
      return <Tag key={k} className={`folha-${lista[k].tag}`}>{lista[k].partes.map((x, j) => (x.forte ? <strong key={j}>{x.texto}</strong> : x.texto))}</Tag>;
    };
    if (lista[i].tag !== "li") { saida.push(um(i)); continue; }
    // Itens seguidos ficam numa lista só, para o leitor de tela dizer quantos são.
    const itens: ReactNode[] = [], comeco = i;
    while (i < lista.length && lista[i].tag === "li") itens.push(um(i++));
    i--;
    saida.push(<ul key={`l${comeco}`} className="folha-ul">{itens}</ul>);
  }
  return <div className="previa-folha" role="region" aria-label={rotulo} tabIndex={0}>{saida}</div>;
}
