// A margem do caderno: as ferramentas à mão, na beirada da folha, e o balão que abre ao
// lado de cada uma. Usada pela folha, pelo quadro infinito e pelo documento de texto, para
// os três terem o mesmo jeito. Aqui ficam só as peças; quem sabe o que cada ferramenta faz
// é a tela que usa a margem.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Nanquim } from "../app/secoes";
import type { DesenhoNanquim } from "../icones/nanquim";
import { textos } from "../textos/pt-BR";
import { gravarPref, lerPref } from "./ferramentas";

const t = textos.caderno;

/** Em que lado da tela as ferramentas ficam. */
export type LadoMargem = "esquerda" | "direita" | "baixo" | "cima";
export const LADOS_MARGEM: LadoMargem[] = ["esquerda", "direita", "baixo", "cima"];

/** Tela estreita (celular): a margem vai sempre para o pé, senão come a folha. */
const ESTREITA = "(max-width: 640px)";
export function useTelaEstreita(): boolean {
  const [v, setV] = useState(() => typeof matchMedia === "function" && matchMedia(ESTREITA).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia(ESTREITA);
    const f = () => setV(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return v;
}

/** O lado das ferramentas que a pessoa escolheu (vale para a folha, o quadro e o documento). */
export function useLadoMargem(): { lado: LadoMargem; escolhido: LadoMargem; mudar: (l: LadoMargem) => void; estreita: boolean } {
  const estreita = useTelaEstreita();
  const [escolhido, setEscolhido] = useState<LadoMargem>(() => { const v = lerPref("caderno-lado") as LadoMargem; return LADOS_MARGEM.includes(v) ? v : "esquerda"; });
  const mudar = (l: LadoMargem) => { setEscolhido(l); gravarPref("caderno-lado", l); };
  return { lado: estreita ? "baixo" : escolhido, escolhido, mudar, estreita };
}

/** O balão aberto: qual é, de que botão ele saiu e se abriu pelo teclado. */
export interface BalaoAberto<T extends string> { qual: T; de: HTMLElement; teclado: boolean }

/** Um balão por vez. Tocar no mesmo botão fecha. */
export function useBalao<T extends string>() {
  const [aberto, setAberto] = useState<BalaoAberto<T> | null>(null);
  const abrir = (qual: T, e: React.MouseEvent<HTMLElement>) => {
    const de = e.currentTarget, teclado = e.detail === 0;
    setAberto((a) => (a?.qual === qual && a.de === de ? null : { qual, de, teclado }));
  };
  /** Abre a partir de um botão sem ter sido tocado (atalho, ou um item de outro menu). */
  const abrirEm = (qual: T, de: HTMLElement, teclado = false) => setAberto({ qual, de, teclado });
  const fechar = () => setAberto(null);
  /** Passa para outro balão no mesmo lugar (as partes de um assunto maior). */
  const trocar = (qual: T) => setAberto((a) => a && { ...a, qual });
  return { aberto, abrir, abrirEm, fechar, trocar };
}

/** Um botão da margem ou do alto: o desenho em nanquim, com a mancha quando está em uso. */
export function BotaoCad({ desenho, nome, ativo, aberto, desligado, className, estilo, balao, parte, aoTocar, children }: {
  desenho?: DesenhoNanquim; nome: string; ativo?: boolean; aberto?: boolean; desligado?: boolean; className?: string; estilo?: React.CSSProperties;
  /** Abre um balão (o leitor de tela avisa). */
  balao?: boolean;
  /** Um nome para achar o botão pela tela. */
  parte?: string;
  aoTocar: (e: React.MouseEvent<HTMLButtonElement>) => void; children?: ReactNode;
}) {
  return (
    <button type="button" className={`cad-b${ativo ? " ativo" : ""}${className ? ` ${className}` : ""}`} style={estilo} data-parte={parte} aria-label={nome} title={nome} disabled={desligado}
      aria-pressed={ativo === undefined ? undefined : ativo} aria-haspopup={balao ? "dialog" : undefined} aria-expanded={balao ? !!aberto : undefined}
      onMouseDown={(e) => e.preventDefault() /* não tira o cursor do texto em edição */} onClick={aoTocar}>
      {children ?? (desenho && <Nanquim desenho={desenho} className="cad-ic" />)}
    </button>
  );
}

/** O balão: abre encostado no botão tocado, dentro da tela do caderno. Esc ou tocar fora
 *  fecham, e tocar na folha já escreve (o balão não prende o toque). */
export function Balao({ aberto, lado, rotulo, className, evitar, aoFechar, children }: {
  aberto: BalaoAberto<string>; lado: LadoMargem; rotulo: string; className?: string; aoFechar: () => void; children: ReactNode;
  /** O que o balão não pode cobrir, no lugar da margem ou do alto (o trecho escolhido, por exemplo). */
  evitar?: () => { left: number; right: number; top: number; bottom: number } | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const { de } = aberto;
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useLayoutEffect(() => {
    const el = ref.current, caixa = el?.offsetParent;
    if (!el || !caixa) return;
    const por = () => {
      const a = de.getBoundingClientRect(), c = caixa.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, f = 10;
      // Encosta na beirada da margem (ou do alto), não em cima dela.
      const m = evitar?.() ?? de.closest(".cad-margem, .cad-alto, .cad-tira")?.getBoundingClientRect() ?? a;
      let x = a.left - c.left + a.width / 2 - w / 2, y = a.top - c.top - f;
      if (lado === "esquerda") x = m.right - c.left + f;
      else if (lado === "direita") x = m.left - c.left - f - w;
      else {
        const acima = m.top - c.top - f - h, abaixo = m.bottom - c.top + (evitar ? f : 2);
        y = lado === "baixo" ? acima : abaixo;
        // Sem lugar do lado pedido, vai para o outro (se lá couber).
        if (evitar && lado === "baixo" && acima < 8 && abaixo + h <= c.height - 8) y = abaixo;
        if (evitar && lado === "cima" && abaixo + h > c.height - 8 && acima >= 8) y = acima;
      }
      x = Math.max(8, Math.min(x, c.width - w - 8));
      y = Math.max(8, Math.min(y, c.height - h - 8));
      setPos((p) => (p && Math.abs(p.x - x) < 0.5 && Math.abs(p.y - y) < 0.5 ? p : { x, y }));
    };
    por();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(por);
    ro?.observe(el);
    ro?.observe(caixa);
    return () => ro?.disconnect();
  }, [de, lado]);
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (!alvo || ref.current?.contains(alvo) || de.contains(alvo) || alvo.closest?.(".react-aria-Popover, .react-aria-ModalOverlay")) return;
      fechar.current();
    };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar.current(); } };
    window.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla, true);
    return () => { window.removeEventListener("pointerdown", fora, true); window.removeEventListener("keydown", tecla, true); };
  }, [de]);
  // Pelo teclado, o foco entra no balão e volta para o botão ao fechar.
  const pronto = pos !== null; // antes de ter lugar na tela, o balão não recebe foco
  useEffect(() => {
    const el = ref.current;
    const campo = pronto ? el?.querySelector<HTMLElement>("[data-foco]") : null;
    if (campo) campo.focus();
    else if (pronto && aberto.teclado) (el?.querySelector<HTMLElement>("[aria-checked=true], [aria-pressed=true]") ?? el?.querySelector<HTMLElement>("button, input, select, [tabindex]"))?.focus();
    return () => { if (el?.contains(document.activeElement)) de.focus(); };
  }, [aberto.teclado, de, pronto]);
  return (
    <div ref={ref} className={className ? `cad-balao ${className}` : "cad-balao"} role="dialog" aria-label={rotulo} style={pos ? { left: pos.x, top: pos.y } : { left: 0, top: 0, visibility: "hidden" }}>
      {children}
    </div>
  );
}

/** Uma linha do balão: desenho, nome e uma explicação curta. */
export function LinhaBalao({ desenho, nome, ajuda, ligado, desligado, aoTocar }: {
  desenho?: DesenhoNanquim; nome: string; ajuda?: string; ligado?: boolean; desligado?: boolean; aoTocar: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button type="button" className={ligado ? "cad-linha ligada" : "cad-linha"} aria-pressed={ligado} disabled={desligado} onMouseDown={(e) => e.preventDefault()} onClick={aoTocar}>
      {desenho && <Nanquim desenho={desenho} className="cad-ic" />}
      <span>{nome}{ajuda && <small>{ajuda}</small>}</span>
      {ligado && <span className="cad-linha-sim">{t.margem.ligado}</span>}
    </button>
  );
}

/** Escolhas curtas numa linha só (espaço entre linhas, lado das ferramentas). */
export function Fileira<T extends string | number>({ rotulo, valor, opcoes, aoMudar }: { rotulo: string; valor: T; opcoes: { valor: T; nome: ReactNode; dito?: string }[]; aoMudar: (v: T) => void }) {
  return (
    <div className="cad-fileira" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} aria-label={o.dito} onMouseDown={(e) => e.preventDefault()} onClick={() => aoMudar(o.valor)}>{o.nome}</button>)}
    </div>
  );
}

/** Escolhas lado a lado, cada uma com o seu desenho (o que apagar, tipo de texto, como ver a folha). */
export function EscolhasBalao<T extends string>({ rotulo, valor, opcoes, aoMudar }: {
  rotulo: string; valor: T; opcoes: { valor: T; nome: string; desenho?: DesenhoNanquim; figura?: ReactNode }[]; aoMudar: (v: T) => void;
}) {
  return (
    <div className="cad-escolhas" role="radiogroup" aria-label={rotulo} data-quantas={opcoes.length}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} onMouseDown={(e) => e.preventDefault()} onClick={() => aoMudar(o.valor)}>
          {o.figura ?? (o.desenho && <Nanquim desenho={o.desenho} className="cad-ic" />)}
          <span>{o.nome}</span>
        </button>
      ))}
    </div>
  );
}

/** Três grossuras, desenhadas como um risco. Tocar na escolhida abre o ajuste fino. */
export function Grossuras({ valores, atual, aoEscolher, aoAjustar }: { valores: number[]; atual: number; aoEscolher: (n: number) => void; aoAjustar: () => void }) {
  const maior = Math.max(...valores, 1);
  return (
    <div className="cad-grossuras" role="radiogroup" aria-label={t.contexto.espessura}>
      {valores.map((v, i) => {
        const sim = Math.abs(v - atual) < 0.01;
        return (
          <button key={i} type="button" role="radio" aria-checked={sim} aria-label={`${t.contexto.espessuras[i] ?? ""} (${v.toFixed(1)} px)${sim ? `. ${t.contexto.tocarAjustes}` : ""}`}
            onMouseDown={(e) => e.preventDefault()} onClick={() => (sim ? aoAjustar() : aoEscolher(v))}>
            <svg viewBox="0 0 46 20" aria-hidden="true"><path d="M4 11C14 6 30 15 42 9" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={1.6 + (Math.min(v, maior) / maior) * 9.5} /></svg>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Tintas ----------

/** O nome de uma cor em português, para quem usa leitor de tela (e para a dica do mouse). */
export function nomeDaCor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const alto = Math.max(r, g, b), baixo = Math.min(r, g, b), d = alto - baixo, l = (alto + baixo) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const nomes = t.margem.cores;
  if (l > 0.96) return nomes.branco;
  if (l < 0.2 && s < 0.45) return nomes.preto;
  if (s < 0.12) return l < 0.4 ? nomes.cinzaEscuro : l > 0.75 ? nomes.cinzaClaro : nomes.cinza;
  let h = alto === r ? ((g - b) / d) % 6 : alto === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const base = h < 14 || h >= 345 ? nomes.vermelho : h < 42 ? (l < 0.45 ? nomes.marrom : nomes.laranja) : h < 66 ? (l < 0.38 ? nomes.oliva : nomes.amarelo)
    : h < 165 ? nomes.verde : h < 195 ? nomes.turquesa : h < 255 ? nomes.azul : h < 290 ? nomes.roxo : nomes.rosa;
  return l < 0.32 ? t.margem.corEscura(base) : l > 0.74 ? t.margem.corClara(base) : base;
}

/** Uma gota de tinta: redonda, com a beira de quem pingou à mão. */
function formaDaGota(k: number): string {
  const p: string[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, r = 14 + Math.sin(a * 3 + k * 2) * 1.1 + Math.sin(a * 5 + k * 3.7) * 0.8;
    p.push(`${(20 + Math.cos(a) * r).toFixed(1)} ${(20 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${p.join("L")}Z`;
}
const GOTAS = Array.from({ length: 5 }, (_x, i) => formaDaGota(i));

export function Gota({ cor, i, escolhida, nome, className, aoTocar, balao, aberto }: {
  cor: string; i: number; escolhida: boolean; nome?: string; className?: string; balao?: boolean; aberto?: boolean; aoTocar: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const rotulo = nome ?? t.margem.tinta(nomeDaCor(cor));
  return (
    <button type="button" className={`cad-tinta${className ? ` ${className}` : ""}`} aria-pressed={escolhida} aria-label={rotulo} title={rotulo}
      aria-haspopup={balao ? "dialog" : undefined} aria-expanded={balao ? !!aberto : undefined}
      onMouseDown={(e) => e.preventDefault() /* não tira o cursor do texto em edição */} onClick={aoTocar}>
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d={GOTAS[i % GOTAS.length]} style={{ fill: cor }} /></svg>
    </button>
  );
}

/** As tintas guardadas e "Outra cor". O seletor do sistema é visível (no iPad, escondido ele não abria);
 *  enquanto arrasta nele, só mostra a prévia; ao confirmar, a cor entra nas guardadas. */
export function Tintas({ cor, guardadas, aoCor, aoPrevia }: { cor: string; guardadas: string[]; aoCor: (c: string) => void; aoPrevia: (c: string) => void }) {
  const seletor = useRef<HTMLInputElement>(null);
  const confirmar = useRef(aoCor);
  confirmar.current = aoCor;
  useEffect(() => {
    const el = seletor.current;
    if (!el) return;
    const f = () => confirmar.current(el.value);
    el.addEventListener("change", f);
    return () => el.removeEventListener("change", f);
  }, []);
  const atual = cor.toLowerCase();
  return (
    <>
      <div className="cad-tintas" role="group" aria-label={t.margem.tintas}>
        {guardadas.map((c, i) => <Gota key={c} cor={c} i={i} escolhida={atual === c.toLowerCase()} aoTocar={() => aoCor(c)} />)}
      </div>
      <label className="cad-linha cad-outra-cor">
        <input ref={seletor} type="color" value={/^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#000000"} onChange={(e) => aoPrevia(e.target.value)} />
        <span>{t.margem.outraCor}</span>
      </label>
    </>
  );
}
