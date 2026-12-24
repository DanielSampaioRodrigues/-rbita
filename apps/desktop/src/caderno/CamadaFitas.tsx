// As fitas de estudo por cima da folha: um toque levanta, outro cobre. Com Selecionar, a
// borracha ou o texto em uso, elas não atrapalham o toque.
import { memo } from "react";
import type { Elemento } from "@orbita/caderno";
import { textos } from "../textos/pt-BR";
import type { FerramentaUI } from "./ferramentas";
import { alternarFita, ehFita, fitaLevantada, useFitas } from "./fita";

const t = textos.caderno.fita;

export const CamadaFitas = memo(function CamadaFitas({ elementos, escala, ferramenta }: { elementos: Elemento[]; escala: number; ferramenta: FerramentaUI }) {
  useFitas();
  const fitas = elementos.filter(ehFita);
  if (!fitas.length || escala <= 0) return null;
  const tocavel = ferramenta !== "selecao" && ferramenta !== "laco" && ferramenta !== "borracha";
  return (
    <div className={tocavel ? "caderno-fitas" : "caderno-fitas parada"}>
      {fitas.map((f) => {
        const vista = fitaLevantada(f.id);
        return (
          <button key={f.id} type="button" className={vista ? "caderno-fita vista" : "caderno-fita"} aria-label={vista ? t.cobrirEsta : t.verEsta} tabIndex={tocavel ? 0 : -1}
            style={{ left: Math.min(f.x1, f.x2) * escala, top: Math.min(f.y1, f.y2) * escala, width: Math.abs(f.x2 - f.x1) * escala, height: Math.abs(f.y2 - f.y1) * escala }}
            onClick={() => alternarFita(f.id)}><span style={{ background: f.cor }} /></button>
        );
      })}
    </div>
  );
});
