// As capas dos cadernos: cores, a galeria e o jeito de caderno de verdade (lombada, motivo a
// pincel e etiqueta com o nome). A mesma capa aparece na estante e na primeira página.
import type { Capa } from "../api";
import { CAPAS_ARTE, urlCapaArte } from "./galeria";
import { DESENHOS_CAPA, NOMES_DESENHO_CAPA, type DesenhoCapa } from "./desenhosCapa";

/** Capas prontas da galeria (gradientes). Ids guardados no dado do caderno. */
export const CAPAS_GALERIA: { id: string; nome: string; css: string }[] = [
  { id: "noite", nome: "Noite", css: "linear-gradient(135deg, #2b3a55, #44709f)" },
  { id: "bosque", nome: "Bosque", css: "linear-gradient(135deg, #3f5e34, #5b7a4c)" },
  { id: "poente", nome: "Poente", css: "linear-gradient(135deg, #a95b7f, #94603d)" },
  { id: "areia", nome: "Areia", css: "linear-gradient(135deg, #8f7738, #dcc48c)" },
  { id: "lavanda", nome: "Lavanda", css: "linear-gradient(135deg, #7c68a8, #b9a6e0)" },
  { id: "carvao", nome: "Carvão", css: "linear-gradient(135deg, #2a2d33, #4a4f58)" },
  { id: "oceano", nome: "Oceano", css: "linear-gradient(135deg, #1b4a5a, #2e8a99)" },
  { id: "cereja", nome: "Cereja", css: "linear-gradient(135deg, #7a2746, #c05d7e)" },
  { id: "menta", nome: "Menta", css: "linear-gradient(135deg, #2f6b57, #7fc4a8)" },
  { id: "grafite", nome: "Grafite", css: "linear-gradient(135deg, #3a3f47, #6f747c)" },
  { id: "amanhecer", nome: "Amanhecer", css: "linear-gradient(135deg, #b2533e, #e0a56a)" },
  { id: "indigo", nome: "Índigo", css: "linear-gradient(135deg, #3a3a7a, #6f68c0)" },
  { id: "floresta", nome: "Floresta", css: "linear-gradient(160deg, #22402e, #4a7a52 70%, #86b06a)" },
  { id: "uva", nome: "Uva", css: "linear-gradient(135deg, #4a2a63, #8a5fa8)" },
];
export { CAPAS_ARTE };

/** A capa com o motivo. O motivo mora na folha da página-capa (o banco só guarda tipo e valor);
 *  capas de antes não têm, e na página ficam como a pessoa deixou. */
export type CapaPintada = Capa & { desenho?: DesenhoCapa | "" };

export function estiloCapa(capa: Capa): React.CSSProperties {
  if (capa.tipo === "imagem") {
    return capa.valor ? { backgroundImage: `url("${capa.valor}")`, backgroundSize: "cover", backgroundPosition: "center" } : { background: "var(--cor-superficie-alternativa)" };
  }
  if (capa.tipo === "galeria") {
    return { background: CAPAS_GALERIA.find((x) => x.id === capa.valor)?.css ?? "var(--cor-superficie-alternativa)" };
  }
  if (capa.tipo === "arte") {
    return { backgroundImage: `url("${urlCapaArte(capa.valor)}")`, backgroundSize: "cover", backgroundPosition: "center" };
  }
  return { background: `var(--capa-${capa.valor || "mar"}, var(--capa-mar))` };
}

/** Quem não escolheu motivo ganha um, sempre o mesmo para o mesmo caderno. */
export function motivoDe(id: string): DesenhoCapa {
  let n = 7;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return NOMES_DESENHO_CAPA[n % NOMES_DESENHO_CAPA.length];
}

/** A letra da etiqueta encolhe para a palavra mais comprida caber inteira, sem partir no meio. */
export function letraDaEtiqueta(nome: string): React.CSSProperties {
  const maior = Math.max(...nome.split(/\s+/).map((x) => x.length), 1);
  return { "--letra": `${Math.min(10.6, 98 / maior).toFixed(1)}cqw` } as React.CSSProperties;
}

/** A lombada e o motivo, por cima da cor. */
export function PanoCapa({ desenho }: { desenho?: string }) {
  const d = desenho && desenho in DESENHOS_CAPA ? DESENHOS_CAPA[desenho as DesenhoCapa] : "";
  return (
    <svg className="capa-pano" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0H25V400H0Z" fill="rgba(12, 18, 32, 0.2)" />
      {d && <path d={d} fill="rgba(255, 255, 255, 0.3)" />}
    </svg>
  );
}
