import { useEffect, useRef, useState } from "react";
import { usePreferencias } from "../estado";
import { textos } from "../textos/pt-BR";
import { arco, horaTexto, ponto, type Faixa } from "./anel";
import { duracao, inicioDaForte, LARGURA_TEMPO, pedacoDaEnergia, RAIO_TEMPO, type Marca } from "./roda";

const t = textos.hoje;
const C = 200, RT = RAIO_TEMPO;
const n = (v: number) => v.toFixed(1);
const FIM = 23.99;

/** Sem movimento quando a pessoa pediu: no baixo estímulo ou no "reduzir animações" do aparelho. */
export function useParado(): boolean {
  const { prefs } = usePreferencias();
  return prefs.baixoEstimulo || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
}

/** Leva a forma da energia de uma para a outra em meio segundo, como quem respira. */
function useRespira(alvo: number[], parado: boolean): number[] {
  const [forma, setForma] = useState(alvo);
  const atual = useRef(alvo);
  useEffect(() => {
    const de = atual.current;
    const mudou = alvo.some((v, i) => Math.abs(v - (de[i] ?? 0)) > 0.12);
    const por = (f: number[]) => { atual.current = f; setForma(f); };
    // O andar do relógio muda a faixa aos poucos: só anima quando a pessoa marcou algo.
    if (parado || !mudou) return por(alvo);
    let quadro = 0;
    const t0 = performance.now();
    const passo = (agora: number) => {
      const k = Math.min(1, (agora - t0) / 520), e = 1 - (1 - k) ** 3;
      por(alvo.map((v, i) => de[i] + (v - de[i]) * e));
      if (k < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, parado]);
  return forma;
}

/**
 * A roda do Hoje: o dia inteiro em 24 horas, com o meio-dia em cima. Por fora, a energia (forte: o
 * que a pessoa marcou; clara: o que ainda vem). Por dentro, o tempo: o que já passou, os
 * compromissos e o sol (a lua, de noite) no agora. Tocar num compromisso mostra qual é; tocar nas
 * faixas explica o que são.
 */
export function Roda({ faixas, agora, marcas, forma: alvo, viva, aoApontar }: {
  faixas: Faixa[]; agora: number; marcas: Marca[]; forma: number[];
  /** Id do compromisso em destaque (a pessoa passou o dedo ou o mouse na linha dele). */
  viva?: string | null; aoApontar?: (id: string | null) => void;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [explica, setExplica] = useState(false);
  const forma = useRespira(alvo, useParado());
  const forte = inicioDaForte(marcas, agora);
  const sol = ponto(agora, RT, C), dia = agora >= 6 && agora < 18;
  const escolhido = faixas.find((f) => f.id === aberto);
  const proximo = faixas.find((f) => f.fim > agora);
  const tocar = (id: string) => { setExplica(false); setAberto((a) => (a === id ? null : id)); };
  const explicar = () => { setAberto(null); setExplica((v) => !v); };

  let frase: React.ReactNode;
  if (explica) frase = <>{t.explicaFora}<br />{t.explicaDentro}<br />{t.explicaClaro}</>;
  else if (escolhido) frase = <><b>{escolhido.titulo}</b><br />{t.dasAs(horaTexto(escolhido.ini), horaTexto(escolhido.fim))}</>;
  else if (!proximo) frase = t.livre;
  else if (proximo.ini <= agora) frase = <><b>{proximo.titulo}</b><br />{t.falta(duracao(proximo.fim - agora))}</>;
  else frase = t.livrePor(duracao(proximo.ini - agora));

  return (
    <div className="roda">
      <svg viewBox="0 0 400 400" role="group" aria-label={t.rotuloRoda(horaTexto(agora), faixas.map((f) => `${horaTexto(f.ini)} ${f.titulo}`))}>
        <g className="roda-energia" onClick={explicar}>
          {forte === null ? <path className="vem" d={pedacoDaEnergia(forma, 0, 24)} /> : (
            <>
              <path className="vem" d={pedacoDaEnergia(forma, 0, forte)} />
              <path d={pedacoDaEnergia(forma, forte, Math.max(agora, forte + 0.3))} />
              <path className="vem" d={pedacoDaEnergia(forma, Math.max(agora, forte + 0.3), 24)} />
            </>
          )}
        </g>
        <g className="roda-tempo" strokeWidth={LARGURA_TEMPO} onClick={explicar}>
          <circle className="trilho" cx={C} cy={C} r={RT} />
          {agora > 0.05 && <path className="ido" d={`${arco(0, Math.min(agora, 12), RT, C)}${agora > 12 ? arco(12, Math.min(agora, FIM), RT, C) : ""}`} />}
        </g>
        {[12, 18, 0, 6].map((h) => { const p = ponto(h, 197, C); return <text key={h} x={n(p[0])} y={n(p[1] + 5)} textAnchor="middle" aria-hidden="true">{h}h</text>; })}
        {faixas.map((f) => {
          const fim = Math.min(f.fim, FIM);
          return (
            <g key={f.id} className={`roda-evento${f.fim <= agora ? " foi" : ""}${viva === f.id ? " viva" : ""}`} role="button" tabIndex={0} aria-pressed={aberto === f.id}
              aria-label={t.rotuloCompromisso(f.titulo, horaTexto(f.ini), horaTexto(f.fim))}
              onClick={() => tocar(f.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tocar(f.id); } }}
              onPointerEnter={() => aoApontar?.(f.id)} onPointerLeave={() => aoApontar?.(null)}>
              <path className="alvo" d={arco(f.ini, fim, RT, C)} />
              <path className="vao" d={arco(Math.max(0, f.ini - 0.09), Math.min(FIM, fim + 0.09), RT, C)} />
              <path className="bloco-tempo" d={arco(f.ini, fim, RT, C)} />
            </g>
          );
        })}
        <g style={{ pointerEvents: "none" }} transform={`translate(${n(sol[0])} ${n(sol[1])})`}>
          <circle className="roda-halo" r="17" />
          {dia ? <circle className="roda-sol" r="12.5" /> : <path className="roda-sol" d="M3 -10.5A10.5 10.5 0 1 0 10 4 8.5 8.5 0 0 1 3 -10.5Z" />}
        </g>
      </svg>
      <div className="roda-meio">
        <div className="roda-hora">{horaTexto(agora)}</div>
        <p className="roda-frase" aria-live="polite">{frase}</p>
      </div>
    </div>
  );
}
