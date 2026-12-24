// A roda do dia (contas puras, testáveis). Por fora, a energia: quanto mais grossa a faixa, mais
// energia. Por dentro, o tempo: o que já passou e os compromissos. As duas usam as mesmas 24 horas.
import { ponto } from "./anel";

/** Uma marca de energia de hoje: a hora (14.5 = 14h30) e o nível, de 0 (muito baixa) a 4 (muito boa). */
export interface Marca { hora: number; nivel: number }

/** A forma tem um ponto a cada 6 minutos, da meia-noite à meia-noite. */
export const PONTOS = 241;
const NIVEL_MAXIMO = 4;
/** Com menos que isto, os dias anteriores não dizem nada: o Órbita não inventa. */
export const DIAS_MINIMOS = 3;

/** Raios, num quadro de 400 × 400: o meio do anel do tempo, a largura dele e onde a energia começa. */
export const RAIO_TEMPO = 132, LARGURA_TEMPO = 21, RAIO_ENERGIA = 147.5;
const CENTRO = 200;

/** Separa os registros por dia: as marcas de hoje e as dos dias anteriores. */
export function separarMarcas(registros: readonly { momento: number; nivel: number }[], hoje: Date): { hoje: Marca[]; antes: Marca[][] } {
  const dias = new Map<string, Marca[]>();
  const chave = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  for (const r of [...registros].sort((a, b) => a.momento - b.momento)) {
    const d = new Date(r.momento), k = chave(d);
    if (!dias.has(k)) dias.set(k, []);
    dias.get(k)!.push({ hora: d.getHours() + d.getMinutes() / 60, nivel: Math.min(NIVEL_MAXIMO, Math.max(0, r.nivel - 1)) });
  }
  const deHoje = dias.get(chave(hoje)) ?? [];
  dias.delete(chave(hoje));
  return { hoje: deHoje, antes: [...dias.values()] };
}

/**
 * Como a energia costuma ser em cada hora, pela média dos dias anteriores (marcas próximas pesam
 * mais). `null` se houver poucos dias marcados. Nas horas em que a pessoa nunca marca, fica perto
 * de zero: sem dado, a faixa fica fina.
 */
export function costume(antes: Marca[][]): number[] | null {
  const comMarca = antes.filter((d) => d.length > 0);
  if (comMarca.length < DIAS_MINIMOS) return null;
  const marcas = comMarca.flat();
  return Array.from({ length: PONTOS }, (_, i) => {
    let soma = 0, peso = 0;
    for (const m of marcas) {
      const w = Math.exp(-((i / 10 - m.hora) ** 2) / (2 * 1.6 ** 2));
      soma += w * m.nivel; peso += w;
    }
    return peso > 0 ? (soma / peso) * Math.min(1, peso) : 0;
  });
}

/** O nível numa hora, passando de uma marca à outra numa curva suave. */
function entre(marcas: Marca[], h: number): number {
  const i = marcas.findIndex((m) => m.hora > h);
  if (i < 0) return marcas[marcas.length - 1].nivel;
  if (i === 0) return marcas[0].nivel;
  const a = marcas[i - 1], b = marcas[i], t = (h - a.hora) / (b.hora - a.hora || 1);
  return a.nivel + ((b.nivel - a.nivel) * (1 - Math.cos(Math.PI * t))) / 2;
}

/**
 * A forma da energia ao longo do dia. Sem nenhuma marca hoje, a roda fica lisa: o Órbita não
 * inventa. Depois da primeira marca: até agora, o que a pessoa disse; dali em diante, uma
 * estimativa pelos dias anteriores, puxada pelo nível de agora, que vai perdendo a força.
 */
export function formaDaEnergia(marcas: Marca[], agora: number, habitual: number[] | null, estimar: boolean): number[] {
  const ate = marcas.filter((m) => m.hora <= agora + 0.02).sort((a, b) => a.hora - b.hora);
  if (!ate.length) return Array.from({ length: PONTOS }, () => 0);
  const primeira = ate[0], atual = ate[ate.length - 1].nivel;
  const usual = (h: number) => (estimar && habitual ? habitual[Math.min(PONTOS - 1, Math.round(h * 10))] : 0);
  const queda = !estimar ? 0.8 : habitual ? 4.5 : 2.5;
  const bruta = Array.from({ length: PONTOS }, (_, i) => {
    const h = i / 10;
    if (h < primeira.hora) return primeira.nivel * Math.exp(-(primeira.hora - h) / 1.1);
    if (h <= agora) return entre(ate, h);
    return Math.max(0, usual(h) + (atual - usual(agora)) * Math.exp(-(h - agora) / queda));
  });
  // O dia começa e termina no mesmo ponto da roda: a última hora volta ao nível da meia-noite.
  for (let i = PONTOS - 15; i < PONTOS; i++) bruta[i] += (bruta[0] - bruta[i]) * ((i - (PONTOS - 16)) / 15);
  // Suaviza (média de quase uma hora para cada lado), para a faixa parecer viva e não um degrau.
  return bruta.map((_, i) => {
    let soma = 0, peso = 0;
    for (let k = -9; k <= 9; k++) {
      const j = i + k;
      if (j < 0 || j >= PONTOS) continue;
      const w = 10 - Math.abs(k);
      soma += bruta[j] * w; peso += w;
    }
    return Math.min(NIVEL_MAXIMO, Math.max(0, soma / peso));
  });
}

/** Onde começa a parte forte da faixa (o que a pessoa marcou de fato). null = nada marcado hoje. */
export function inicioDaForte(marcas: Marca[], agora: number): number | null {
  const ate = marcas.filter((m) => m.hora <= agora + 0.02);
  return ate.length ? Math.max(0, Math.min(...ate.map((m) => m.hora)) - 0.35) : null;
}

/** O desenho de um pedaço da faixa da energia, da hora `a` à hora `b`. */
export function pedacoDaEnergia(forma: number[], a: number, b: number): string {
  if (b <= a) return "";
  const raio = (h: number) => {
    const i = Math.min(PONTOS - 1, Math.max(0, h * 10)), k = Math.floor(i);
    return RAIO_ENERGIA + 3 + 6.8 * (forma[k] + ((forma[k + 1] ?? forma[k]) - forma[k]) * (i - k));
  };
  let fora = "", dentro = "";
  for (let h = a; ; h = Math.min(b, h + 0.1)) {
    const p = ponto(h, raio(h), CENTRO), q = ponto(h, RAIO_ENERGIA, CENTRO);
    fora += `${fora ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    dentro = `L${q[0].toFixed(1)} ${q[1].toFixed(1)}${dentro}`;
    if (h >= b) break;
  }
  return `${fora}${dentro}Z`;
}

/** "55 min", "2 h", "1 h 20 min". */
export function duracao(horas: number): string {
  const m = Math.max(1, Math.round(horas * 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

/** Um pedaço da própria roda, para o botão de cada nível de energia (quadro de 48 × 48). */
export function amostraDoNivel(k: number): string {
  const grossura = 2.5 + k * 4.9, r = 46, A = 0.46, cy = 24 + (r * (1 + Math.cos(A))) / 2;
  const p = (raio: number, a: number) => `${(24 + Math.sin(a) * r).toFixed(1)} ${(cy - Math.cos(a) * r + (raio - r) * -1).toFixed(1)}`;
  const fora = r + grossura / 2, dentro = r - grossura / 2;
  return `M${p(fora, -A)}A${r} ${r} 0 0 1 ${p(fora, A)}L${p(dentro, A)}A${r} ${r} 0 0 0 ${p(dentro, -A)}Z`;
}
