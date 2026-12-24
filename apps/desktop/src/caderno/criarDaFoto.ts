// Guarda a foto no cofre e cria o que ela vira: documento, quadro ou caderno com a foto.
import { cenaVazia, limitesDe, papelPadrao, serializarCena, type Elemento, type Texto } from "@orbita/caderno";
import { api, type Caderno, type LeituraDeFoto } from "../api";
import { CAPA_NA_PAGINA, SEM_CAPA } from "./capa";
import { ajustarConectores, type MedidaTexto } from "./edicao";
import { quadroDaFoto, textoDaFoto, type FotoGuardada } from "./foto";
import { tamanhoImportado } from "./importarPaginas";
import { gravarOnde } from "./onde";
import { textos } from "../textos/pt-BR";

const t = textos.caderno.foto;

/** Uma foto escolhida, ainda fora do cofre. */
export interface FotoNova { url: string; largura: number; altura: number; nome: string }
/** No que a foto vira. "aqui" é o que já está aberto. */
export type DestinoFoto = "aqui" | "documento" | "quadro" | "foto";

/** As páginas que acabaram de sair de uma foto: ao abrir, aparece o aviso para conferir. */
const recentes = new Set<string>();
export const marcarLida = (pagina: string) => void recentes.add(pagina);
export const ehRecente = (pagina: string) => recentes.has(pagina);
export const esquecerLida = (pagina: string) => void recentes.delete(pagina);

/** As fotos de onde a página saiu (ficam no papel dela). */
export function fotosDe(papel: unknown): string[] {
  const f = (papel as { fotos?: unknown } | null | undefined)?.fotos;
  return Array.isArray(f) ? f.filter((x): x is string => typeof x === "string" && !!x) : [];
}

export async function guardarFotos(dono: string, fotos: FotoNova[]): Promise<FotoGuardada[]> {
  const saida: FotoGuardada[] = [];
  for (const f of fotos) saida.push({ anexoId: (await api.anexarBytes(dono, f.nome.replace(/\.[^.]+$/, "") + ".jpg", f.url.slice(f.url.indexOf(",") + 1))).id, largura: f.largura, altura: f.altura });
  return saida;
}

let tela: CanvasRenderingContext2D | null = null;
/** A largura de uma linha na letra do app. */
export function medirLinha(linha: string, tamanho: number): number {
  tela ??= document.createElement("canvas").getContext("2d");
  if (!tela) return linha.length * tamanho * 0.52;
  tela.font = `${tamanho}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
  return tela.measureText(linha).width;
}
const linhasDe = (x: Texto) => x.texto.split("</p>").length - 1 || 1;
const MEDIDA: MedidaTexto = { altura: (x) => linhasDe(x) * x.tamanho * 1.32, largura: (x) => Math.min(x.largura, Math.max(...x.texto.split("</p>").map((l) => medirLinha(l.replace(/<[^>]+>/g, ""), x.tamanho))) + 8) };

/** As caixas lidas da foto, longe da borda do quadro (perto dela ele empurraria tudo), com as setas já nas beiradas, e o espaço que elas ocupam. */
export function caixasDaFoto(leitura: LeituraDeFoto, fotos: FotoGuardada[], canto?: { x: number; y: number }): { elementos: Elemento[]; ids: string[]; duvidas: number; limites: { x: number; y: number; largura: number; altura: number } | null } {
  const q = quadroDaFoto(leitura.quadro ?? { titulo: "", itens: [], ligacoes: [] }, fotos, medirLinha, () => crypto.randomUUID(), canto);
  const elementos = ajustarConectores(q.elementos, MEDIDA);
  return { ...q, elementos, limites: limitesDe(elementos, MEDIDA.altura, MEDIDA.largura) };
}

/** Cria o documento, o quadro ou o caderno. Devolve o que abrir. */
export async function criarDaFoto(destino: Exclude<DestinoFoto, "aqui">, leitura: LeituraDeFoto | null, fotos: FotoNova[], novo: { cor: string; pastaId: string }): Promise<Caderno> {
  const hoje = new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  const titulo = destino === "quadro" ? leitura?.quadro?.titulo || leitura?.quadro?.itens.find((i) => i.tipo === "titulo")?.texto : destino === "documento" ? textoDaFoto(leitura?.html ?? "", []).titulo : "";
  const nome = (titulo ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || t.nomeDoDia(hoje);
  const modo = destino === "documento" ? "documento" : destino === "quadro" ? "infinito" : "caderno";
  const cad = await api.salvarCaderno({ id: "", nome, modo, capa: { tipo: "cor", valor: novo.cor }, capaCena: modo === "infinito" ? "" : modo === "documento" ? CAPA_NA_PAGINA : SEM_CAPA, pastaId: novo.pastaId, criadoEm: 0 });
  const guardadas = await guardarFotos(cad.id, fotos), ids = guardadas.map((f) => f.anexoId);
  const [pg] = await api.listarPaginasCaderno(cad.id);
  if (!pg) return cad;
  if (destino === "documento") {
    await api.salvarPaginaCaderno({ ...pg, papel: { ...papelPadrao(), texto: true, fotos: ids } });
    await api.salvarCenaCaderno(pg.id, serializarCena({ ...cenaVazia(), documento: textoDaFoto(leitura?.html ?? "", guardadas).html }));
    marcarLida(pg.id);
  } else if (destino === "quadro") {
    const { elementos, limites: l } = caixasDaFoto(leitura!, guardadas);
    await api.salvarPaginaCaderno({ ...pg, papel: { ...papelPadrao(), modelo: "pontilhado", espacamento: 40, fotos: ids } });
    await api.salvarCenaCaderno(pg.id, serializarCena({ ...cenaVazia(), elementos }));
    // Abre já mostrando tudo o que veio da foto.
    if (l) await gravarOnde(cad.id, { pagina: pg.id, n: 1, total: 1, quando: Date.now(), vista: { x: l.x - 80, y: l.y - 80, w: l.largura + 160, h: l.altura + 160 } }).catch(() => {});
    marcarLida(pg.id);
  } else {
    // Só a foto: cada uma é uma página, e dá para escrever por cima.
    for (const [i, f] of guardadas.entries()) {
      const dados = { tamanho: tamanhoImportado(f.largura, f.altura), papel: { ...papelPadrao(), modelo: "proprio", anexoId: f.anexoId } };
      await api.salvarPaginaCaderno(i ? { id: "", cadernoId: cad.id, ordem: pg.ordem + i, titulo: "", marcado: false, criadoEm: 0, ...dados } : { ...pg, ...dados });
    }
  }
  return cad;
}
