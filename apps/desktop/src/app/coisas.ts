// Tudo o que dá para achar pelo nome: os espaços e as coisas guardadas neles. Usado pelo campo
// do alto e por "Buscar ou fazer algo" (Ctrl + K).
import { useEffect, useState } from "react";
import { api } from "../api";
import { usePreferencias } from "../estado";
import { semAcento } from "../fichas";
import { Ajuda, type LucideIcon } from "../icones";
import { SECOES_JUNTAS, type SecaoMenu } from "../preferencias";
import { textos } from "../textos/pt-BR";
import { pedirAbrir } from "./abrirDepois";

const t = textos.paleta;

export interface Coisa { id: string; nome: string; tipo: string; secao: SecaoMenu; projeto?: string; antes?: () => void; tela?: "ajuda"; icone?: LucideIcon; palavras?: string }

/** Os itens que batem com o que a pessoa escreveu (sem acento, em qualquer parte do nome). */
export function filtrar<T extends { nome: string }>(itens: T[], busca: string, maximo = 12): T[] {
  const q = semAcento(busca);
  if (!q) return itens.slice(0, maximo);
  const comeca: T[] = [], contem: T[] = [];
  for (const i of itens) { const n = semAcento(i.nome); if (n.startsWith(q)) comeca.push(i); else if (n.includes(q)) contem.push(i); }
  return [...comeca, ...contem].slice(0, maximo);
}

/** Só o que tem uma palavra começando com o texto: no campo do alto, a lista precisa ser curta e certeira. */
export function certeiros<T extends { nome: string }>(itens: T[], busca: string, maximo = 4): T[] {
  const q = semAcento(busca);
  if (q.length < 2) return [];
  return itens.filter((i) => { const n = semAcento(i.nome); return n.startsWith(q) || n.includes(` ${q}`); })
    .sort((a, b) => Number(!semAcento(a.nome).startsWith(q)) - Number(!semAcento(b.nome).startsWith(q)))
    .slice(0, maximo);
}

/** Os espaços que a pessoa não escondeu. */
export function useLugares(): Coisa[] {
  const { prefs } = usePreferencias();
  return prefs.menu.ordem.filter((s) => !prefs.menu.ocultos.includes(s) && !SECOES_JUNTAS[s])
    .map((s) => ({ id: `s${s}`, nome: textos.secoes[s], tipo: t.tipos.ir, secao: s }));
}

/** A Ajuda e cada assunto dos Ajustes: só aparecem para quem procura, e também por outras palavras ("pin" acha Segurança). */
export const DO_APP: Coisa[] = [
  { id: "ajuda", nome: textos.ajuda.titulo, tipo: t.tipos.ir, secao: "ajustes", tela: "ajuda", icone: Ajuda, palavras: textos.ajuda.palavras },
  ...Object.entries(textos.ajustes.entradas).map(([id, e]): Coisa => ({
    id: `a${id}`, nome: e.nome, tipo: textos.secoes.ajustes, secao: "ajustes", palavras: e.palavras, antes: () => pedirAbrir("ajuste", id),
  })),
];

/** Acha no nome ou numa palavra inteira da lista de cada um: "senha" serve, "sen" não. */
export function doApp(busca: string, maximo = 3): Coisa[] {
  const q = semAcento(busca);
  const porPalavra = q.length < 2 ? [] : DO_APP.filter((c) => semAcento(c.palavras ?? "").split(" ").includes(q));
  return [...new Set([...certeiros(DO_APP, busca, maximo), ...porPalavra])].slice(0, maximo);
}

/** Projetos, cadernos, livros e o que mais tem nome. Lê do banco cada vez que `ativo` liga. */
export function useCoisas(ativo: boolean): Coisa[] {
  const [coisas, setCoisas] = useState<Coisa[]>([]);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const quieto = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
    void Promise.all([
      quieto(api.listarProjetos()), quieto(api.listarCadernos()), quieto(api.listarLivros()), quieto(api.listarIdeias()),
      quieto(api.listarFichas("pet")), quieto(api.listarFichas("exame")), quieto(api.listarFichas("obra")), quieto(api.listarHobbies()), quieto(api.listarFichas("fazer")),
    ]).then(([projetos, cadernos, livros, ideias, pets, exames, obras, hobbies, fazer]) => {
      if (!vivo) return;
      setCoisas([
        ...projetos.map((p): Coisa => ({ id: `p${p.id}`, nome: p.titulo, tipo: t.tipos.projeto, secao: "projetos", projeto: p.id })),
        ...cadernos.map((c): Coisa => ({ id: `c${c.id}`, nome: c.nome, tipo: t.tipos.caderno, secao: "caderno", antes: () => pedirAbrir("caderno", c.id) })),
        ...livros.map((l): Coisa => ({ id: `l${l.id}`, nome: l.titulo, tipo: t.tipos.livro, secao: "leitura", antes: () => pedirAbrir("livro", l.id) })),
        ...pets.map((p): Coisa => ({ id: `b${p.id}`, nome: p.titulo, tipo: t.tipos.pet, secao: "pets", antes: () => pedirAbrir("pet", p.id) })),
        ...exames.map((e): Coisa => ({ id: `e${e.id}`, nome: e.titulo, tipo: t.tipos.exame, secao: "saude", antes: () => pedirAbrir("abaSaude", "exames") })),
        ...obras.map((o): Coisa => ({ id: `o${o.id}`, nome: o.titulo, tipo: t.tipos.obra, secao: "hobbies", antes: () => pedirAbrir("obra", o.id) })),
        ...hobbies.map((h): Coisa => ({ id: `h${h.id}`, nome: h.nome, tipo: t.tipos.interesse, secao: "hobbies", antes: () => pedirAbrir("hobby", h.id) })),
        ...fazer.filter((f) => f.estado === "aberta").map((f): Coisa => ({ id: `f${f.id}`, nome: f.titulo, tipo: t.tipos.fazer, secao: "inicio" })),
        ...ideias.map((i): Coisa => ({ id: `i${i.id}`, nome: i.texto, tipo: t.tipos.ideia, secao: "ideias" })),
      ]);
    });
    return () => { vivo = false; };
  }, [ativo]);
  return coisas;
}
