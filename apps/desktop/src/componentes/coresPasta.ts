// As cores das pastas, divididas entre o Caderno (abas da estante) e Projetos
// (pastas de atalho). O nome fica sempre na cor de texto do tema, então o
// contraste não depende da cor da pasta. Mudar aqui muda os dois.
export const CORES_PASTA = {
  areia: "#e2c27d", pessego: "#f0b48c", rosa: "#eaa8bd", lavanda: "#b9a8e3", ceu: "#9cc0ea",
  mar: "#86c9c4", menta: "#a7d8b2", musgo: "#b5c47a", terra: "#cfa182", cinza: "#b9bec7",
} as const;
export type CorPasta = keyof typeof CORES_PASTA;
export const NOMES_COR_PASTA = Object.keys(CORES_PASTA) as CorPasta[];
export const corDaPasta = (c?: string) => CORES_PASTA[(c && c in CORES_PASTA ? c : "areia") as CorPasta];
/** Cor de ícone que contrasta com um fundo hex (claro → escuro, escuro → claro). */
export function corContraste(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#1f2937";
  const n = parseInt(m[1], 16);
  const canal = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const lum = 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
  return lum > 0.4 ? "#1f2937" : "#f5f3ee";
}
