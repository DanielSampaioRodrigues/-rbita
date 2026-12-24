// Ligações da folha: um desenho, uma caixa ou uma imagem que leva a uma página, a outro caderno
// ou a um site. Aparece como um clipe pequeno logo fora do canto; tocar nele leva até lá.
import { memo, useEffect, useState } from "react";
import { Button, Form, Input, Label, TextField } from "react-aria-components";
import type { Elemento, Ligacao } from "@orbita/caderno";
import { api, type Caderno, type PaginaCaderno } from "../api";
import { Nanquim } from "../app/secoes";
import { Janela } from "../componentes/Janela";
import { textos } from "../textos/pt-BR";
import { limitesDoElemento, type MedidaTexto } from "./edicao";
import type { FerramentaUI } from "./ferramentas";
import { LinhaBalao } from "./Margem";

const t = textos.caderno.ligacao;

/** O endereço de um site, completo e seguro; null se não for um. */
export function endereco(texto: string): string | null {
  const s = texto.trim();
  if (!s || /\s/.test(s)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/:]+:\d/.test(s) ? s : `https://${s}`);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.href : null;
  } catch { return null; }
}

/** Uma ligação por marca: várias linhas de um desenho ligadas juntas têm um clipe só. */
export function ligacoesDe(els: Elemento[], medida: MedidaTexto): { ligacao: Ligacao; x: number; y: number }[] {
  const m = new Map<string, { ligacao: Ligacao; x: number; y: number }>();
  for (const e of els) {
    if (!e.ligacao?.alvo) continue;
    const l = limitesDoElemento(e, medida);
    if (!l) continue;
    const a = m.get(e.ligacao.id);
    m.set(e.ligacao.id, { ligacao: e.ligacao, x: Math.max(a?.x ?? -Infinity, l.x + l.largura), y: Math.min(a?.y ?? Infinity, l.y) });
  }
  return [...m.values()];
}

export const CamadaLigacoes = memo(function CamadaLigacoes({ elementos, medida, escala, ferramenta, largura, aoIr }: { elementos: Elemento[]; medida: MedidaTexto; escala: number; ferramenta: FerramentaUI; largura: number; aoIr: (l: Ligacao) => void }) {
  const l = ligacoesDe(elementos, medida);
  if (!l.length || escala <= 0) return null;
  const tocavel = ferramenta !== "borracha";
  return (
    <div className={tocavel ? "caderno-ligacoes" : "caderno-ligacoes parada"}>
      {l.map(({ ligacao, x, y }) => (
        <button key={ligacao.id} type="button" className="caderno-ligacao" aria-label={t.ir(ligacao.nome)} title={t.ir(ligacao.nome)} tabIndex={tocavel ? 0 : -1}
          style={{ left: Math.max(20, Math.min(x * escala + 20, largura * escala - 22)), top: Math.max(22, y * escala - 20) }} onClick={() => aoIr(ligacao)}><Nanquim desenho="link" className="cad-ic" /></button>
      ))}
    </div>
  );
});

/** "Ligar a…": escolhe a página, o caderno ou o site. */
export function JanelaLigar({ aberta, atual, caderno, paginas, aqui, Miniatura, aoFechar, aoLigar }: {
  aberta: boolean; atual: Ligacao | undefined; caderno: Caderno; paginas: PaginaCaderno[]; /** A página em que a seleção está. */ aqui: string;
  Miniatura: (p: PaginaCaderno) => React.ReactNode; aoFechar: () => void; aoLigar: (l: Omit<Ligacao, "id"> | null) => void;
}) {
  return (
    <Janela titulo={t.titulo} aberta={aberta} aoFechar={aoFechar}>
      {aberta && <Escolher atual={atual} caderno={caderno} paginas={paginas} aqui={aqui} Miniatura={Miniatura} aoLigar={(l) => { aoLigar(l); aoFechar(); }} />}
    </Janela>
  );
}

function Escolher({ atual, caderno, paginas, aqui, Miniatura, aoLigar }: { atual: Ligacao | undefined; caderno: Caderno; paginas: PaginaCaderno[]; aqui: string; Miniatura: (p: PaginaCaderno) => React.ReactNode; aoLigar: (l: Omit<Ligacao, "id"> | null) => void }) {
  const [outros, setOutros] = useState<Caderno[]>([]);
  const [site, setSite] = useState(atual?.tipo === "site" ? atual.alvo : "");
  const [ruim, setRuim] = useState(false);
  useEffect(() => { let vivo = true; api.listarCadernos().then((l) => { if (vivo) setOutros(l.filter((c) => c.id !== caderno.id)); }, () => {}); return () => { vivo = false; }; }, [caderno.id]);
  const alheias = paginas.filter((p) => p.id !== aqui);
  return (
    <div className="ligar">
      {atual && <div className="cad-lista"><LinhaBalao desenho="separar" nome={t.tirar} ajuda={t.hoje(atual.nome)} aoTocar={() => aoLigar(null)} /></div>}
      <Form onSubmit={(e) => { e.preventDefault(); const url = endereco(site); if (!url) { setRuim(true); return; } aoLigar({ tipo: "site", alvo: url, nome: new URL(url).hostname.replace(/^www\./, "") }); }}>
        <TextField className="campo" value={site} onChange={(v) => { setSite(v); setRuim(false); }}>
          <Label className="campo-rotulo">{t.site}</Label>
          <span className="ligar-site"><Input className="entrada-texto sozinha" inputMode="url" autoCapitalize="none" placeholder={t.siteExemplo} /><Button className="botao" type="submit" isDisabled={!site.trim()}>{t.ligar}</Button></span>
        </TextField>
        <p className="campo-ajuda" role="status">{ruim ? t.siteRuim : ""}</p>
      </Form>
      {alheias.length > 0 && (
        <section aria-label={t.pagina}>
          <h3>{t.pagina}</h3>
          <div className="cad-minis">
            {alheias.map((p) => {
              const n = paginas.indexOf(p) + 1, nome = p.titulo || t.numero(n);
              return <button key={p.id} type="button" aria-current={atual?.alvo === p.id ? "true" : undefined} aria-label={t.numero(n) + (p.titulo ? `: ${p.titulo}` : "")} onClick={() => aoLigar({ tipo: "pagina", alvo: p.id, nome })}>{Miniatura(p)}<span>{p.titulo || n}</span></button>;
            })}
          </div>
        </section>
      )}
      {outros.length > 0 && (
        <section aria-label={t.caderno}>
          <h3>{t.caderno}</h3>
          <div className="cad-lista">{outros.map((c) => <LinhaBalao key={c.id} desenho={c.modo === "infinito" ? "quadro" : c.modo === "documento" ? "papel" : "caderno"} nome={c.nome} ligado={atual?.alvo === c.id} aoTocar={() => aoLigar({ tipo: "caderno", alvo: c.id, nome: c.nome })} />)}</div>
        </section>
      )}
    </div>
  );
}
