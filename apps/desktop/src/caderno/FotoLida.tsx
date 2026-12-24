// A foto da lousa (ou do livro, ou da folha): escolher, dizer no que ela vira e, depois,
// conferir o que ficou em dúvida comparando com o pedaço da foto.
import type { Editor } from "@tiptap/react";
import { getMarkRange } from "@tiptap/core";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Button, Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { api, type EstadoIa, type LeituraDeFoto } from "../api";
import { Nanquim } from "../app/secoes";
import { Aviso } from "../componentes/Campo";
import { Janela } from "../componentes/Janela";
import { reduzirImagem } from "../fundo";
import type { DesenhoNanquim } from "../icones/nanquim";
import { textos } from "../textos/pt-BR";
import { esquecerLida, type DestinoFoto, type FotoNova } from "./criarDaFoto";
import { lerCaixa, recorte } from "./foto";
import { iaDoCaderno } from "./iaModelo";
import { Balao, LinhaBalao, type BalaoAberto } from "./Margem";

const t = textos.caderno.foto;
const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));
const MAXIMO = 6;
/** Bem maior que a tela: letra pequena no canto da lousa precisa dar para ler. */
const LADO_MAIOR = 2000;

const medir = (url: string) => new Promise<{ largura: number; altura: number }>((ok, erro) => { const i = new Image(); i.onload = () => ok({ largura: i.naturalWidth, altura: i.naturalHeight }); i.onerror = () => erro(new Error(t.naoAbriu)); i.src = url; });
async function prepararFoto(f: File): Promise<FotoNova> {
  const u = URL.createObjectURL(f);
  try { const url = await reduzirImagem(u, LADO_MAIOR); return { url, nome: f.name || "foto", ...(await medir(url)) }; } catch { throw new Error(t.naoAbriu); } finally { URL.revokeObjectURL(u); }
}
async function girarFoto(f: FotoNova): Promise<FotoNova> {
  const i = new Image(); i.src = f.url; await i.decode();
  const c = document.createElement("canvas"); c.width = f.altura; c.height = f.largura;
  const g = c.getContext("2d")!; g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(i, 0, 0);
  return { ...f, url: c.toDataURL("image/jpeg", 0.88), largura: c.width, altura: c.height };
}

export type LugarDaFoto = "estante" | "caderno" | "quadro" | "documento";
const DESENHO: Record<DestinoFoto, DesenhoNanquim> = { aqui: "texto", documento: "papel", quadro: "quadro", foto: "imagem" };

/** Botão de foto de qualquer tela: `escolher()` abre a câmera ou os arquivos; `tela` é o que desenhar. */
export function useFoto({ onde, aoUsar }: { onde: LugarDaFoto; aoUsar: (destino: DestinoFoto, leitura: LeituraDeFoto | null, fotos: FotoNova[]) => Promise<void> }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [fotos, setFotos] = useState<FotoNova[]>([]);
  const [vendo, setVendo] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState<DestinoFoto | null>(null);
  const [ia, setIa] = useState<EstadoIa | null | undefined>(undefined);
  const vez = useRef(0);
  const aberta = fotos.length > 0;
  useEffect(() => { if (aberta) api.estadoIa().then(setIa, () => setIa(null)); }, [aberta]);
  const quemLe = iaDoCaderno(ia ?? null);
  const fechar = () => { vez.current++; setFotos([]); setVendo(0); setErro(null); setLendo(null); };
  const juntar = async (lista: File[]) => {
    setErro(null);
    try {
      const novas: FotoNova[] = [];
      for (const f of lista.slice(0, MAXIMO - fotos.length)) novas.push(await prepararFoto(f));
      setFotos((x) => [...x, ...novas]); setVendo(fotos.length);
    } catch (e) { if (aberta) setErro(mensagem(e)); else setAvisoSolto(mensagem(e)); }
  };
  const [avisoSolto, setAvisoSolto] = useState<string | null>(null);
  const virar = async (destino: DestinoFoto) => {
    const minha = ++vez.current;
    setErro(null); setLendo(destino);
    try {
      const quadro = destino === "quadro" || (destino === "aqui" && onde === "quadro");
      const leitura = destino === "foto" ? null : await api.lerFotoIa(fotos.map((f) => f.url), quadro ? "quadro" : "texto");
      if (minha !== vez.current) return; // a pessoa desistiu enquanto a IA lia
      await aoUsar(destino, leitura, fotos);
      if (minha === vez.current) fechar();
    } catch (e) {
      if (minha === vez.current) { setErro(mensagem(e)); setLendo(null); }
    }
  };
  const destinos: DestinoFoto[] = [...(onde === "estante" ? [] : ["aqui" as const]), "documento", "quadro", "foto"];
  const atual = fotos[Math.min(vendo, fotos.length - 1)];
  const tela = (
    <>
      <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void juntar(l); }} />
      <Janela titulo={t.titulo} aberta={!!avisoSolto} aoFechar={() => setAvisoSolto(null)} pequena><p>{avisoSolto}</p></Janela>
      <ModalOverlay className="foto-tela" isOpen={aberta} onOpenChange={(v) => !v && fechar()}>
        <Modal className="foto-janela">
          <Dialog className="foto-dialogo">
            <div className="foto-alto">
              <Button className="cad-b" aria-label={t.voltar} onPress={fechar}><Nanquim desenho="voltar" className="cad-ic" /></Button>
              <Heading slot="title">{t.titulo}</Heading>
            </div>
            <div className="foto-vista">
              {atual && <img src={atual.url} alt={t.alt(fotos.indexOf(atual) + 1, fotos.length)} />}
              {fotos.length > 1 && (
                <div className="foto-fila" role="group" aria-label={t.fotos}>
                  {fotos.map((f, i) => <button key={i} type="button" aria-current={f === atual || undefined} aria-label={t.ver(i + 1)} onClick={() => setVendo(i)}><img src={f.url} alt="" /></button>)}
                </div>
              )}
              {!lendo && atual && (
                <div className="foto-acoes">
                  <button type="button" onClick={() => void girarFoto(atual).then((g) => setFotos((x) => x.map((f) => (f === atual ? g : f))))}>{t.girar}</button>
                  {fotos.length < MAXIMO && <button type="button" onClick={() => arquivo.current?.click()}>{t.outra}</button>}
                  {fotos.length > 1 && <button type="button" onClick={() => { setFotos((x) => x.filter((f) => f !== atual)); setVendo(0); }}>{t.tirar}</button>}
                </div>
              )}
            </div>
            <div className="foto-opcoes">
              {lendo && lendo !== "foto" ? (
                <div role="status">
                  <h2>{t.lendo}</h2>
                  <p>{t.lendoAjuda(quemLe?.provedor.nome ?? "")}</p>
                  <button type="button" className="foto-parar" onClick={() => { vez.current++; setLendo(null); }}>{t.parar}</button>
                </div>
              ) : (
                <>
                  <h2>{t.pergunta(fotos.length)}</h2>
                  <Aviso>{erro}</Aviso>
                  <div className="cad-lista">
                    {destinos.map((d) => {
                      const [nome, ajuda] = d === "aqui" ? t.aqui[onde as Exclude<LugarDaFoto, "estante">] : t.destinos[d];
                      return <LinhaBalao key={d} desenho={DESENHO[d]} nome={nome} ajuda={ajuda} desligado={!!lendo || (d !== "foto" && !quemLe)} aoTocar={() => void virar(d)} />;
                    })}
                  </div>
                  {ia !== undefined && <p className="cad-ajuda">{quemLe ? t.quemLe(quemLe.provedor.nome) : t.semIa}</p>}
                </>
              )}
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
  return { escolher: () => arquivo.current?.click(), tela };
}

/** O pedaço da foto em volta de uma palavra. */
function Recorte({ foto, caixa, palavra, aoTocar }: { foto: string; caixa: string; palavra: string; aoTocar: () => void }) {
  const [img, setImg] = useState<{ url: string; largura: number; altura: number } | null | "falta">(null);
  useEffect(() => {
    let vivo = true;
    setImg(null);
    if (!foto) { setImg("falta"); return; }
    api.imagemAnexo(foto).then(async (url) => { const m = await medir(url); if (vivo) setImg({ url, ...m }); }).catch(() => { if (vivo) setImg("falta"); });
    return () => { vivo = false; };
  }, [foto]);
  if (img === "falta") return <p className="cad-ajuda">{t.semFoto}</p>;
  if (!img) return <span className="foto-recorte" aria-hidden="true" />;
  const r = recorte(lerCaixa(caixa), img.largura, img.altura);
  return <button type="button" className="foto-recorte" aria-label={t.pedaco(palavra)} onClick={aoTocar}><svg viewBox={`${r.x} ${r.y} ${r.w} ${r.h}`} aria-hidden="true"><image href={img.url} width={img.largura} height={img.altura} /></svg></button>;
}

type MarcaDom = HTMLElement;
const marcasEm = (raiz: HTMLElement | null) => (raiz ? [...raiz.querySelectorAll<MarcaDom>(":is(.doc-conteudo, .caderno-caixa-area) mark[data-duvida]")].filter((m) => !m.closest("[aria-hidden=true], .mini-pagina")) : []);
const editorDe = (m: HTMLElement) => (m.closest(".ProseMirror") as (HTMLElement & { editor?: Editor }) | null)?.editor;

/** O aviso depois de ler ("duas palavras em dúvida") e o balão que compara cada uma com a foto. */
export function ConferirFoto({ raiz, pagina, fotos, aberto, aoFechar, aoMudarCaixa }: {
  raiz: RefObject<HTMLElement | null>; pagina: string; fotos: string[];
  /** O aviso está à vista (acabou de ler, ou a pessoa pediu no menu). */
  aberto: boolean; aoFechar: () => void;
  /** Resolver a dúvida número `i` de uma caixa de texto que não está em edição. */
  aoMudarCaixa?: (texto: string, i: number, palavra: string | null) => void;
}) {
  const [n, setN] = useState(0);
  const [balao, setBalao] = useState<BalaoAberto<"duvida"> | null>(null);
  const [corrigindo, setCorrigindo] = useState<string | null>(null);
  const [vendoFoto, setVendoFoto] = useState(false);
  const contar = useCallback(() => setN(marcasEm(raiz.current).length), [raiz]);
  const temFoto = fotos.length > 0;
  // O texto muda por muitos caminhos (digitar, desfazer, apagar): conta de novo quando ele muda.
  useEffect(() => {
    const el = raiz.current;
    if (!el || !temFoto) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const obs = new MutationObserver(() => { clearTimeout(id); id = setTimeout(contar, 150); });
    obs.observe(el, { childList: true, subtree: true });
    contar();
    return () => { obs.disconnect(); clearTimeout(id); };
  }, [raiz, temFoto, contar]);
  const abrir = useCallback((m: HTMLElement, teclado: boolean) => {
    const r = m.getBoundingClientRect(), c = raiz.current?.getBoundingClientRect();
    if (c && (r.top < c.top + 60 || r.bottom > c.bottom - 220)) m.scrollIntoView({ block: "center", inline: "center" });
    setCorrigindo(null);
    requestAnimationFrame(() => setBalao({ qual: "duvida", de: m, teclado }));
  }, [raiz]);
  // Tocar na palavra em amarelo também abre a comparação.
  useEffect(() => {
    const el = raiz.current;
    if (!el || !temFoto) return;
    const toque = (e: MouseEvent) => { const m = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("mark[data-duvida]"); if (m && editorDe(m) && window.getSelection()?.isCollapsed !== false) abrir(m, false); };
    el.addEventListener("click", toque);
    return () => el.removeEventListener("click", toque);
  }, [raiz, temFoto, abrir]);
  const marca = balao?.de ?? null;
  const todas = balao ? marcasEm(raiz.current) : [];
  const indice = marca ? todas.indexOf(marca) : -1;
  const resolver = (palavra: string | null) => {
    if (!marca) return;
    const ed = editorDe(marca), teclado = balao!.teclado || corrigindo !== null;
    if (ed) {
      const pos = ed.view.posAtDOM(marca, 0), tipo = ed.schema.marks.duvida, faixa = getMarkRange(ed.state.doc.resolve(pos), tipo) ?? getMarkRange(ed.state.doc.resolve(pos + 1), tipo);
      if (faixa) {
        const tr = ed.state.tr;
        if (palavra !== null) tr.replaceWith(faixa.from, faixa.to, ed.schema.text(palavra, ed.state.doc.nodeAt(faixa.from)?.marks.filter((x) => x.type !== tipo)));
        else tr.removeMark(faixa.from, faixa.to, tipo);
        ed.view.dispatch(tr);
      }
    } else {
      const area = marca.closest<HTMLElement>("[data-texto]");
      if (area) aoMudarCaixa?.(area.dataset.texto!, [...area.querySelectorAll("mark[data-duvida]")].indexOf(marca), palavra);
    }
    setBalao(null); setCorrigindo(null);
    // Vai para a próxima dúvida, se houver.
    setTimeout(() => { contar(); const resto = marcasEm(raiz.current); if (resto.length) abrir(resto[Math.min(indice, resto.length - 1)], teclado); }, 80);
  };
  if (!temFoto) return null;
  const palavra = marca?.textContent ?? "";
  return (
    <>
      {aberto && !balao && (
        <div className="cad-dica foto-aviso" role="status">
          <p>{n ? t.lida(n) : t.lidaSemDuvida}</p>
          <div>
            {n > 0 && <button type="button" className="cad-dica-ok" onClick={(e) => { const m = marcasEm(raiz.current)[0]; if (m) abrir(m, e.detail === 0); }}>{t.conferir}</button>}
            <button type="button" className="cad-dica-ok" onClick={() => setVendoFoto(true)}>{t.verFoto}</button>
            <button type="button" className="cad-dica-ok" onClick={() => { esquecerLida(pagina); aoFechar(); }}>{t.pronto}</button>
          </div>
        </div>
      )}
      {balao && marca && (
        <Balao key={indice} aberto={balao} lado="cima" rotulo={t.duvida(palavra)} className="foto-balao" evitar={() => (marca.isConnected ? marca.getBoundingClientRect() : null)} aoFechar={() => { setBalao(null); setCorrigindo(null); }}>
          <h2>{t.duvida(palavra)}</h2>
          <Recorte foto={marca.dataset.foto ?? ""} caixa={marca.dataset.caixa ?? ""} palavra={palavra} aoTocar={() => { setBalao(null); setVendoFoto(true); }} />
          {corrigindo === null ? (
            <div className="cad-lista">
              <LinhaBalao desenho="certo" nome={t.certo} aoTocar={() => resolver(null)} />
              <LinhaBalao desenho="lapis" nome={t.corrigir} aoTocar={() => setCorrigindo(palavra)} />
            </div>
          ) : (
            <form className="foto-corrigir" onSubmit={(e) => { e.preventDefault(); if (corrigindo.trim()) resolver(corrigindo.trim()); }}>
              <input autoFocus aria-label={t.palavraCerta} value={corrigindo} onChange={(e) => setCorrigindo(e.target.value)} onFocus={(e) => e.target.select()} spellCheck lang="pt-BR" />
              <button type="submit" className="botao principal" disabled={!corrigindo.trim()}>{t.trocar}</button>
            </form>
          )}
          {todas.length > 1 && indice >= 0 && <p className="cad-ajuda">{t.quantas(indice + 1, todas.length)}</p>}
        </Balao>
      )}
      <VerFotos fotos={fotos} aberta={vendoFoto} aoFechar={() => setVendoFoto(false)} />
    </>
  );
}

/** A foto original, grande. */
export function VerFotos({ fotos, aberta, aoFechar }: { fotos: string[]; aberta: boolean; aoFechar: () => void }) {
  const [urls, setUrls] = useState<string[]>([]);
  const chave = fotos.join();
  useEffect(() => { if (aberta) void Promise.all(fotos.map((id) => api.imagemAnexo(id).catch(() => ""))).then((u) => setUrls(u.filter(Boolean))); }, [aberta, chave]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Janela titulo={t.original(fotos.length)} aberta={aberta} aoFechar={aoFechar} larga>
      <div className="foto-originais">{urls.map((u, i) => <img key={i} src={u} alt={t.alt(i + 1, urls.length)} />)}</div>
      <div className="janela-acoes"><Button className="botao" onPress={aoFechar} autoFocus>{textos.comum.fechar}</Button></div>
    </Janela>
  );
}
