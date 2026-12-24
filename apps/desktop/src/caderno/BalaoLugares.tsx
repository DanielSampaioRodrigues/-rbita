// O balão "Lugares deste quadro": pedaços guardados do quadro infinito, com miniatura, mais
// ver o quadro inteiro, guardar o que está na tela e o zoom.
import { useState, type ComponentType } from "react";
import type { Cena } from "@orbita/caderno";
import type { PaginaCaderno } from "../api";
import { limitesDoElemento, type MedidaTexto } from "./edicao";
import type { Lugar } from "./lugares";
import { BotaoCad, LinhaBalao } from "./Margem";
import { textos } from "../textos/pt-BR";

const tl = textos.caderno.margem.lugares;
/** Tamanho da miniatura, em px. */
const MINI = { w: 140, h: 88 };

export function Lugares({ lugares, atual, pagina, cena, imagemUrl, medida, largura, zoom, sugestao, Miniatura, aoIr, aoInteiro, aoGuardar, aoNome, aoTirar, aoZoom }: {
  lugares: Lugar[]; atual: Lugar | "tudo" | null; pagina: PaginaCaderno; cena: Cena | undefined; imagemUrl: (id: string) => string | undefined; medida: MedidaTexto; largura: number; zoom: number;
  /** O nome que o Órbita sugere para o lugar que está na tela. */
  sugestao: () => string;
  Miniatura: ComponentType<{ pagina: PaginaCaderno; cena: Cena | undefined; imagemUrl: (id: string) => string | undefined; largura: number }>;
  aoIr: (l: Lugar) => void; aoInteiro: () => void; aoGuardar: (nome: string) => void; aoNome: (id: string, nome: string) => void; aoTirar: (id: string) => void; aoZoom: (fator: number) => void;
}) {
  const [nome, setNome] = useState<{ de: string | null; texto: string } | null>(null);
  const aqui = atual && atual !== "tudo" ? atual : null;
  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const n = nome?.texto.trim();
    if (!nome || !n) return;
    if (nome.de) aoNome(nome.de, n); else aoGuardar(n);
    setNome(null);
  };
  return (
    <>
      <h2>{tl.titulo}</h2>
      {lugares.length ? (
        <div className="cad-lugares">
          {lugares.map((l) => {
            const k = Math.min(MINI.w / l.w, MINI.h / l.h);
            // Só o que aparece nesse pedaço: o quadro pode ser enorme.
            const els = (cena?.elementos ?? []).filter((e) => { const c = limitesDoElemento(e, medida); return !!c && c.x < l.x + l.w && c.x + c.largura > l.x && c.y < l.y + l.h && c.y + c.altura > l.y; });
            return (
              <button key={l.id} type="button" aria-current={aqui?.id === l.id ? "true" : undefined} onClick={() => aoIr(l)}>
                <span className="cad-lugar-mini" aria-hidden="true">
                  <span style={{ transform: `translate(${MINI.w / 2 - (l.x + l.w / 2) * k}px, ${MINI.h / 2 - (l.y + l.h / 2) * k}px)` }}><Miniatura pagina={pagina} cena={{ elementos: els }} imagemUrl={imagemUrl} largura={largura * k} /></span>
                </span>
                {l.nome}
              </button>
            );
          })}
        </div>
      ) : <p className="cad-ajuda">{tl.vazio}</p>}
      {nome ? (
        <form className="cad-lugar-nome" onSubmit={guardar}>
          <input className="entrada-texto sozinha" aria-label={tl.nome} value={nome.texto} maxLength={40} autoFocus onFocus={(e) => e.currentTarget.select()} onChange={(e) => setNome({ ...nome, texto: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.nativeEvent.stopImmediatePropagation(); setNome(null); } }} />
          <button type="submit" className="botao principal" disabled={!nome.texto.trim()}>{tl.salvar}</button>
        </form>
      ) : (
        <div className="cad-lista">
          <LinhaBalao desenho="inteira" nome={tl.inteiro} aoTocar={aoInteiro} />
          {!aqui && <LinhaBalao desenho="marcador" nome={tl.guardar} ajuda={tl.guardarAjuda} aoTocar={() => setNome({ de: null, texto: sugestao() })} />}
          {aqui && <LinhaBalao desenho="lapis" nome={tl.mudarNome(aqui.nome)} aoTocar={() => setNome({ de: aqui.id, texto: aqui.nome })} />}
          {aqui && <LinhaBalao desenho="lixeira" nome={tl.tirar(aqui.nome)} ajuda={tl.tirarAjuda} aoTocar={() => aoTirar(aqui.id)} />}
        </div>
      )}
      <div className="cad-lugar-zoom">
        <span>{tl.zoom}</span>
        <BotaoCad nome={tl.menos} aoTocar={() => aoZoom(1 / 1.25)}><b aria-hidden="true">−</b></BotaoCad>
        <span role="status">{Math.round(zoom * 100)}%</span>
        <BotaoCad nome={tl.mais} aoTocar={() => aoZoom(1.25)}><b aria-hidden="true">+</b></BotaoCad>
      </div>
    </>
  );
}
