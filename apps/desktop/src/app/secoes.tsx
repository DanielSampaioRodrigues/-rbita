// Os espaços do Órbita: o ícone de cada um, o "planeta" (disco na cor do espaço, com o ícone
// dentro) e os grupos em que aparecem na tela Mais.
import { BatteryMedium, BookOpen, Books, CalendarDays, FolderKanban, Heart, LayoutGrid, Lightbulb, ListChecks, Palette, PenLine, Quote, SlidersHorizontal, Sparkles, Sun, Timer, Wallet, type LucideIcon } from "../icones";
import type { SecaoMenu } from "../preferencias";

/** As seções do app (a lista e a ordem de fábrica ficam em preferencias.ts, junto da validação do menu). */
export type Secao = SecaoMenu;

export const ICONES: Record<Secao, LucideIcon> = {
  inicio: Sun, organizacao: LayoutGrid, ideias: Lightbulb, projetos: FolderKanban, agenda: CalendarDays,
  rotinas: ListChecks, foco: Timer, energia: BatteryMedium, dinheiro: Wallet, saude: Heart, cuidado: Quote,
  estudos: BookOpen, hobbies: Sparkles, leitura: Books, caderno: PenLine, aparencia: Palette, ajustes: SlidersHorizontal,
};

/** Os grupos da tela Mais. Aparência e Ajustes ficam no grupo "O app", montado à parte. */
export const GRUPOS_DE_ESPACOS: { id: "dia" | "criar" | "aprender" | "cuidar"; secoes: Secao[] }[] = [
  { id: "dia", secoes: ["agenda", "rotinas", "foco", "organizacao"] },
  { id: "criar", secoes: ["caderno", "ideias", "projetos"] },
  { id: "aprender", secoes: ["estudos", "leitura", "hobbies"] },
  { id: "cuidar", secoes: ["saude", "dinheiro"] },
];

/**
 * O planeta de um espaço: um disco num tom claro da cor dele, com o ícone na cor cheia.
 * Chapado de propósito (decisão de Dan, 17/12/2026: com degradê "pesou").
 * A cor vem de --c-<espaço>, definida em estilos/ceu.css.
 */
export function Astro({ secao, icone, pequeno, cor }: { secao?: Secao; icone?: LucideIcon; pequeno?: boolean; cor?: string }) {
  const Icone = icone ?? (secao ? ICONES[secao] : Sun);
  return (
    <span className={pequeno ? "astro p" : "astro"} style={{ "--cor": cor ?? (secao ? `var(--c-${secao})` : "var(--c-app)") } as React.CSSProperties} aria-hidden="true">
      <Icone size={pequeno ? "1em" : "1.2em"} strokeWidth={1.9} aria-hidden="true" />
    </span>
  );
}
