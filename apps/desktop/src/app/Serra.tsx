// A serra no pé das telas: camadas de um perfil de montanha, no pigmento do espaço; as de longe,
// mais claras, como em neblina. É só enfeite: fica no fim do conteúdo e some no baixo estímulo.
import { memo, type CSSProperties } from "react";
import type { Secao } from "./secoes";

/** Uma linha de serra que atravessa a tela. `s` muda o desenho; sempre igual para o mesmo valor. */
export function perfil(y: number, altura: number, s: number): string {
  let p = "M0 150";
  for (let x = 0; x <= 1200; x += 5) {
    const onda = 0.5 * Math.sin(x / 150 + s) + 0.28 * Math.sin(x / 61 + s * 2.3) + 0.13 * Math.sin(x / 27 + s * 4.1) + 0.05 * Math.sin(x / 10 + s * 7);
    p += `L${x} ${(y - altura * onda).toFixed(1)}`;
  }
  return `${p}L1200 150Z`;
}

export const SILHUETAS = {
  gato: "M60 100C58 84 63 72 70 65 66 61 64.5 56 65 50L64.5 38.5 71.5 44.5C75 43 80 43 83.5 44.5L90.5 38.5 90 50C90.5 56 89 61 85 65 94 73 98 86 96.5 98 101 98 105 95 106 89 107 82 104 77 106.5 71 108 67.5 113 69 112.5 73 111.5 78 114 83 112.5 91 111 102 102 107 92 107H62C59 106 60 103 60 100Z",
  cao: "M43 54C42.5 50 45 48 48.5 47.5L59 44.5C62 37 69 32.5 77 33 86 33.5 91 41 91.5 50 92 58 95 65 100 74 106 85 109.5 94 109 101 114 100 117.5 96 119 89 119.5 86.5 123 87 123 90 122 101 116 108 107 108H62C60 108 60 104.5 62.5 104L70 102.5C70.5 93 66 86 66.5 76 67 71 68 67.5 69 64.5 62 65.5 53 65 47 62.5 43.5 61 43 57.5 43 54Z",
};

export const Serra = memo(function Serra({ de }: { de: Secao | "tudo" }) {
  const cor = `var(--c-${de})`, k = de.length;
  const tom = (pct: number) => `color-mix(in srgb, ${cor} ${pct}%, var(--cor-fundo))`;
  return (
    <div className="serra" style={{ "--serra-cor": cor } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 1200 150" preserveAspectRatio="xMidYMax slice">
        <path style={{ fill: tom(13) }} d={perfil(52, 44, k * 0.7)} />
        <path style={{ fill: tom(26) }} d={perfil(78, 38, k * 1.3 + 2)} />
        <path style={{ fill: tom(44) }} d={perfil(104, 30, k * 2.1 + 4)} />
        {de === "pets" ? (
          <g style={{ fill: "var(--serra-frente)" }}>
            <path d="M560 150Q700 112 850 118T1200 128V150Z" />
            <path transform="translate(832 20) scale(.92)" d={SILHUETAS.gato} />
            <path transform="translate(925 21) scale(.92)" d={SILHUETAS.cao} />
          </g>
        ) : <path style={{ fill: "var(--serra-frente)" }} d={perfil(132, 16, k * 3.1 + 1)} />}
      </svg>
    </div>
  );
});
