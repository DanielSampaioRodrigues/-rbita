// Os espaços do Órbita: o ícone de cada um (traço de nanquim com uma mancha de cor) e os
// grupos em que aparecem na tela Tudo.
import type { CSSProperties } from "react";
import { BatteryMedium, BookOpen, Books, CalendarDays, FolderKanban, Heart, LayoutGrid, Lightbulb, ListChecks, Palette, PenLine, Quote, SlidersHorizontal, Sparkles, Sun, Tag, Timer, Wallet, Footprints, useDesenhoDaCasa, type LucideIcon } from "../icones";
import { NANQUIM, type DesenhoNanquim } from "../icones/nanquim";
import type { SecaoMenu } from "../preferencias";

/** As seções do app (a lista e a ordem de fábrica ficam em preferencias.ts, junto da validação do menu). */
export type Secao = SecaoMenu;

/** Ícones das famílias comuns: usados quando o tema da pessoa tem um jeito próprio de ícone. */
export const ICONES: Record<Secao, LucideIcon> = {
  inicio: Sun, organizacao: LayoutGrid, ideias: Lightbulb, projetos: FolderKanban, agenda: CalendarDays,
  rotinas: ListChecks, foco: Timer, energia: BatteryMedium, dinheiro: Wallet, saude: Heart, cuidado: Quote,
  estudos: BookOpen, hobbies: Sparkles, leitura: Books, caderno: PenLine, compras: Tag, pets: Footprints,
  aparencia: Palette, ajustes: SlidersHorizontal,
};

/** Os grupos da tela Tudo. Aparência e Ajustes ficam no grupo "O app", montado à parte. */
export const GRUPOS_DE_ESPACOS: { id: "dia" | "criar" | "cuidar"; secoes: Secao[] }[] = [
  { id: "dia", secoes: ["agenda", "rotinas", "foco", "compras", "organizacao"] },
  { id: "criar", secoes: ["caderno", "ideias", "projetos", "estudos", "leitura"] },
  { id: "cuidar", secoes: ["saude", "pets", "hobbies", "dinheiro"] },
];

/** O pigmento da mancha de cada desenho (--m-<cor>, em estilos/ceu.css). */
const MANCHA: Partial<Record<DesenhoNanquim, string>> = {
  inicio: "vida", caderno: "anil", agenda: "anil", saude: "vinho", pets: "ocre", compras: "musgo", hobbies: "agua", tudo: "agua", rotinas: "musgo", foco: "vida",
  organizacao: "ocre", ideias: "ocre", projetos: "musgo", estudos: "agua", leitura: "vinho", dinheiro: "musgo", aparencia: "vida", ajustes: "anil",
};

/** Um desenho de nanquim. A mancha só aparece onde o CSS deixa (ver .mancha em ceu.css). */
export function Nanquim({ desenho, className }: { desenho: DesenhoNanquim; className?: string }) {
  const d: { traco: string; mancha?: string } = NANQUIM[desenho];
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      {d.mancha && <path className="mancha" transform="translate(2.6 2.2)" d={d.mancha} />}
      <path fill="currentColor" d={d.traco} />
    </svg>
  );
}

/** O quadradinho de marcar, com o visto a pincel. O visto aparece com a classe .feito em volta (ou .ligado). */
export function Visto() {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="visto"><path fill="currentColor" d={NANQUIM.caixa.traco} /><path className="marca-visto" fill="currentColor" d={NANQUIM.visto.traco} /></svg>;
}

/**
 * O ícone de um espaço. `icone` troca o desenho por um ícone comum (um tipo de estudo, um foco
 * salvo), na cor do espaço; `cor` é uma cor escolhida pela pessoa (a etiqueta de uma ideia).
 */
export function Astro({ secao, desenho, icone, pequeno, cor }: { secao?: Secao; desenho?: DesenhoNanquim; icone?: LucideIcon; pequeno?: boolean; cor?: string }) {
  const daCasa = useDesenhoDaCasa();
  const nome: DesenhoNanquim | undefined = desenho ?? (secao === "energia" || secao === "cuidado" ? "saude" : secao);
  const Icone = icone ?? (!daCasa && secao ? ICONES[secao] : undefined);
  const estilo = { "--cor": cor ?? (secao ? `var(--c-${secao})` : "var(--c-app)"), "--mancha": cor ? `color-mix(in srgb, ${cor} 45%, var(--cor-fundo))` : nome && `var(--m-${MANCHA[nome] ?? "anil"})` } as CSSProperties;
  return (
    <span className={`astro${pequeno ? " p" : ""}${cor ? " cheio" : ""}`} style={estilo} aria-hidden="true">
      {Icone ? <Icone strokeWidth={1.75} aria-hidden="true" /> : nome && <Nanquim desenho={nome} />}
    </span>
  );
}
