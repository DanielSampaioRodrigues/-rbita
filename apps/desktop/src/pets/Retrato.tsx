import { memo } from "react";
import { perfil, SILHUETAS } from "../app/Serra";
import { useImagemAnexo } from "../organizacao/partes";
import type { DadosPet } from "./contas";

/** Quatro horas do dia, para os retratos sem foto não saírem iguais: céu, serra de longe, serra de perto, frente. */
const TINTAS = [["#e2d3bd", "#c7a98c", "#a07a62", "#2f2a35"], ["#cddbd2", "#9fb8a8", "#6f8f80", "#232f33"], ["#d9d3de", "#aea3bb", "#80759a", "#2b2840"], ["#ecd6c6", "#d6a78c", "#b17a62", "#3a2a2c"]];
const PATA = "M24 24C29 24 34 30 33 36 32 40 28 38.5 24 38.5S16 40 15 36C14 30 19 24 24 24ZM11 18.5a3 4 0 1 0 .01 0M19 9.5a3 4.3 0 1 0 .01 0M29 9.5a3 4.3 0 1 0 .01 0M37 18.5a3 4 0 1 0 .01 0";

/** O retrato redondo: a foto, ou a silhueta do bicho contra a serra. */
export const Retrato = memo(function Retrato({ dados, vez }: { dados: DadosPet; vez: number }) {
  const foto = useImagemAnexo(dados.foto ?? "");
  if (dados.foto) return <span className="pet-retrato">{foto && <img src={foto} alt="" />}</span>;
  const c = TINTAS[vez % TINTAS.length];
  return (
    <span className="pet-retrato">
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <rect width="160" height="160" fill={c[0]} />
        <path transform={`translate(${-70 * (vez % 5)} 0)`} fill={c[1]} d={perfil(84, 16, vez * 2 + 1)} />
        <path transform={`translate(${-70 * (vez % 5)} 20)`} fill={c[2]} d={perfil(88, 9, vez * 3 + 2)} />
        <path fill={c[3]} d="M0 106H160V170H0Z" />
        {dados.especie === "outro" ? <path transform="translate(38 20) scale(1.75)" fill={c[3]} d={PATA} /> : <path fill={c[3]} d={SILHUETAS[dados.especie]} />}
      </svg>
    </span>
  );
});
