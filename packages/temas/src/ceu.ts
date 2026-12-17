import type { Tema } from "./tipos";

/**
 * Tema padrão desde a 0.56.0: o céu. De dia, azul muito claro com tinta azul-marinho;
 * de noite, o azul-marinho vira o fundo. O amarelo do sol não é cor do tema: ele marca
 * o "agora" e vem do CSS do app (--cor-sol), igual em todos os temas.
 */
export const ceu: Tema = {
  id: "ceu",
  nome: "Céu",
  cantos: 1.4,
  sombra: false,
  claro: {
    fundo: "#f3f6fc",
    superficie: "#fafbfe",
    superficieAlternativa: "#e7ecf7",
    texto: "#131a33",
    textoSuave: "#485373",
    borda: "#cfd7e8",
    bordaControle: "#6b7594",
    destaque: "#1b2757",
    textoSobreDestaque: "#f3f6fc",
    foco: "#1c5fc0",
    atencao: "#8a4a26",
  },
  escuro: {
    fundo: "#0c1124",
    superficie: "#121831",
    superficieAlternativa: "#1b2344",
    texto: "#eef1fa",
    textoSuave: "#a8b1cf",
    borda: "#27325a",
    bordaControle: "#7c89b3",
    destaque: "#dfe5f7",
    textoSobreDestaque: "#0c1124",
    foco: "#8fc0f5",
    atencao: "#e2a47c",
  },
  baixoEstimulo: {
    claro: { destaque: "#4b5368", foco: "#3d4249" },
    escuro: { destaque: "#b3b9c9", textoSobreDestaque: "#0c1124", foco: "#c4c7cc" },
  },
};
