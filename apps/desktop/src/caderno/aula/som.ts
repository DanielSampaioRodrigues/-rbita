// O som da aula fora do tocador: passar para texto no computador e salvar num arquivo só.
import { useSyncExternalStore } from "react";
import { api } from "../../api";
import { base64ParaBytes, bytesParaBase64 } from "../../hobbies/midia";
import { chaveFalas, emParagrafos, lerTextoAula, type Aula, type TextoAula } from "./aulas";

const TAXA = 16_000;

/** Um pedaço do som em mono, 16 kHz e 16 bits (o que a transcrição e o arquivo .wav usam). */
async function amostras(anexoId: string): Promise<Int16Array<ArrayBuffer>> {
  const bytes = base64ParaBytes(await api.bytesAnexo(anexoId));
  const som = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(bytes.buffer);
  const n = som.length, saida = new Int16Array(n), canais = Array.from({ length: som.numberOfChannels }, (_x, i) => som.getChannelData(i));
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (const c of canais) v += c[i];
    saida[i] = Math.max(-1, Math.min(1, v / canais.length)) * 32767;
  }
  return saida;
}

// ---------- Passar para texto ----------

export interface Passando { aulaId: string; parte: number; total: number }
let passando: Passando | null = null;
let vez = 0;
const ouvintes = new Set<() => void>();
const por = (p: Passando | null) => { passando = p; ouvintes.forEach((f) => f()); };
export const usePassando = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => passando);

export const lerTexto = (aulaId: string): Promise<TextoAula> => api.lerValor(chaveFalas(aulaId)).then(lerTextoAula);

/** Passa a aula para texto, pedaço por pedaço, guardando a cada um. Parar no meio não perde
 *  o que já saiu: a próxima vez continua dali. */
export async function passarParaTexto(aula: Aula, aoAndar: (t: TextoAula) => void): Promise<void> {
  if (passando) return;
  const minha = ++vez;
  let t = await lerTexto(aula.id);
  const faltam = aula.pedacos.filter((p) => !t.prontos.includes(p.anexoId));
  try {
    for (const p of faltam) {
      por({ aulaId: aula.id, parte: aula.pedacos.indexOf(p) + 1, total: aula.pedacos.length });
      const som = await amostras(p.anexoId);
      if (minha !== vez) return;
      const frases = await api.transcreverSom(bytesParaBase64(new Uint8Array(som.buffer)));
      if (minha !== vez) return;
      const novas = emParagrafos(frases.map((f) => ({ ...f, de: p.de + f.de, ate: p.de + f.ate })));
      t = { prontos: [...t.prontos, p.anexoId], falas: [...t.falas, ...novas].sort((a, b) => a.em - b.em) };
      await api.gravarValor(chaveFalas(aula.id), t);
      aoAndar(t);
    }
  } finally {
    if (minha === vez) por(null);
  }
}
export const pararDePassar = () => { vez++; por(null); };

// ---------- Um arquivo só ----------

/** Cabeçalho de um .wav mono de 16 bits. */
export function cabecalhoWav(bytes: number, taxa = TAXA): ArrayBuffer {
  const b = new ArrayBuffer(44), d = new DataView(b), s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); };
  s(0, "RIFF"); d.setUint32(4, 36 + bytes, true); s(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, taxa, true); d.setUint32(28, taxa * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); s(36, "data"); d.setUint32(40, bytes, true);
  return b;
}

/** A gravação inteira num .wav, que abre em qualquer aparelho. */
export async function somEmArquivo(aula: Aula): Promise<Blob> {
  const partes: Blob[] = [];
  let bytes = 0;
  for (const p of aula.pedacos) { const a = await amostras(p.anexoId); bytes += a.byteLength; partes.push(new Blob([a])); }
  return new Blob([cabecalhoWav(bytes), ...partes], { type: "audio/wav" });
}
