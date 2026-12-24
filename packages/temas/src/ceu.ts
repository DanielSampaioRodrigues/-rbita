import type { Tema } from "./tipos";

/**
 * Tema padrão. O nome vem da 0.56.0 (claro de dia, azul-escuro de noite); desde a 0.58.0 a
 * paleta é papel branco com tinta azul-marinho. Os pigmentos dos espaços e o amarelo do sol
 * não são cores do tema: vêm do CSS do app (estilos/ceu.css), iguais em todos os temas.
 */
export const ceu: Tema = {
  id: "ceu",
  nome: "Céu",
  cantos: 0.9,
  sombra: false,
  claro: {
    fundo: "#ffffff",
    superficie: "#ffffff",
    superficieAlternativa: "#f2f3f4",
    texto: "#1c2948",
    textoSuave: "#566079",
    borda: "#dfe2e8",
    bordaControle: "#77809a",
    destaque: "#1c2948",
    textoSobreDestaque: "#ffffff",
    foco: "#3c5c8c",
    atencao: "#97492f",
  },
  escuro: {
    fundo: "#111829",
    superficie: "#151d31",
    superficieAlternativa: "#1b2439",
    texto: "#eceff6",
    textoSuave: "#a9b3c9",
    borda: "#2b3550",
    bordaControle: "#7a87a5",
    destaque: "#eceff6",
    textoSobreDestaque: "#111829",
    foco: "#86a5d6",
    atencao: "#dc9478",
  },
  baixoEstimulo: {
    claro: { destaque: "#4b5368", foco: "#3d4249" },
    escuro: { destaque: "#b3b9c9", textoSobreDestaque: "#111829", foco: "#c4c7cc" },
  },
};
