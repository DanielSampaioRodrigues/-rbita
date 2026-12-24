// A estante: onde a pessoa parou, as pastas em abas e os cadernos com capa de caderno.
// Caderno tem lombada e etiqueta; quadro e documento aparecem como folha solta, com o que há
// dentro. Aqui é só mostrar e escolher; criar, mudar e apagar ficam com a tela que usa.
import { lerCena, limitesDe, type Cena } from "@orbita/caderno";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { Button, Header, Menu, MenuItem, MenuSection, MenuTrigger, Popover, Separator, Text } from "react-aria-components";
import { api, type AchadoCaderno, type Caderno, type PaginaCaderno, type PastaCaderno } from "../api";
import { Cabeca } from "../app/Cabeca";
import { Nanquim } from "../app/secoes";
import { corDaPasta } from "../componentes/coresPasta";
import { useMudancas } from "../dados";
import type { DesenhoNanquim } from "../icones/nanquim";
import { textos } from "../textos/pt-BR";
import { capaIntocada, capaNaPagina, lerCenaCapa, temCapaCena } from "./capa";
import { RenderCapaCena } from "./CapaEditor";
import { estiloCapa, letraDaEtiqueta, motivoDe, PanoCapa, type CapaPintada } from "./capasProntas";
import { gravarPref, lerPref } from "./ferramentas";
import { ProcurarNosCadernos } from "./Procurar";
import { aPartirDe, lerOnde, quandoFoi, ultimoCaderno, type OndeParou } from "./onde";

const t = textos.caderno;
const te = t.estante;

/** A miniatura de uma página (vem da tela do caderno, que sabe desenhar folhas). */
type Miniatura = ComponentType<{ pagina: PaginaCaderno; cena: Cena | undefined; imagemUrl: (id: string) => string | undefined; largura: number }>;
type Ordem = "criacao" | "nome" | "recente";
const ORDENS: Ordem[] = ["criacao", "recente", "nome"];
const medidaLarga = (pg: PaginaCaderno, medidaDe: (t: string) => { largura: number; altura: number }) => medidaDe(pg.tamanho);

export function Estante({ cadernos, pastas, Miniatura, medidaDe, papelDe, aoAbrir, aoNovo, aoFoto, aoNovaPasta, aoEditar, aoExcluir, aoEditarPasta, aoExcluirPasta, aoMover, aoAchado, aoApagados }: {
  cadernos: Caderno[]; pastas: PastaCaderno[]; Miniatura: Miniatura; medidaDe: (tamanho: string) => { largura: number; altura: number }; papelDe: (pg: PaginaCaderno) => string;
  aoAbrir: (c: Caderno) => void; aoNovo: (modo: Caderno["modo"], pastaId: string) => void; aoFoto: (pastaId: string) => void; aoNovaPasta: () => void;
  aoEditar: (c: Caderno) => void; aoExcluir: (c: Caderno) => void; aoEditarPasta: (p: PastaCaderno) => void; aoExcluirPasta: (p: PastaCaderno) => void;
  aoMover: (c: Caderno, pastaId: string) => void;
  aoAchado: (a: AchadoCaderno) => void; aoApagados: () => void;
}) {
  const [procurando, setProcurando] = useState(false);
  const [onde, setOnde] = useState<Record<string, OndeParou>>({});
  const mudancas = useMudancas();
  useEffect(() => { let vivo = true; void lerOnde().then((o) => { if (vivo) setOnde(o); }); return () => { vivo = false; }; }, [mudancas]);
  // "Ver os apagados" só aparece na estante vazia se houver algum para recuperar.
  const [temApagados, setTemApagados] = useState(false);
  useEffect(() => { let vivo = true; void api.listarApagadosCaderno().then((l) => { if (vivo) setTemApagados(l.length > 0); }, () => undefined); return () => { vivo = false; }; }, [mudancas, cadernos]);
  const [pastaId, setPastaIdBruto] = useState(() => lerPref("caderno-pasta") ?? "");
  const setPastaId = (id: string) => { setPastaIdBruto(id); gravarPref("caderno-pasta", id); };
  const [ordem, setOrdemBruta] = useState<Ordem>(() => { const v = lerPref("caderno-ordem"); return v === "nome" || v === "recente" ? v : "criacao"; });
  const setOrdem = (o: Ordem) => { setOrdemBruta(o); gravarPref("caderno-ordem", o); };
  const pasta = pastas.find((p) => p.id === pastaId) ?? null; // pasta apagada: volta para todos
  const quando = useCallback((c: Caderno) => onde[c.id]?.quando ?? c.criadoEm, [onde]);
  const mostrados = useMemo(() => {
    const l = pasta ? cadernos.filter((c) => c.pastaId === pasta.id) : cadernos;
    if (ordem === "nome") return [...l].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));
    if (ordem === "recente") return [...l].sort((a, b) => quando(b) - quando(a));
    return l;
  }, [cadernos, pasta, ordem, quando]);
  const parouId = ultimoCaderno(onde, cadernos.map((c) => c.id));
  const parou = cadernos.find((c) => c.id === parouId);

  return (
    <div className="pagina estante">
      <Cabeca titulo={te.titulo} intro={t.intro}>
        <MenuTrigger>
          <Button className="estante-novo"><Nanquim desenho="mais" className="cad-ic" />{te.novo}</Button>
          <Popover className="menu-popover cad-menu" placement="bottom end">
            <Menu aria-label={te.novo} onAction={(k) => { if (k === "pasta") aoNovaPasta(); else if (k === "foto") aoFoto(pasta?.id ?? ""); else aoNovo(k as Caderno["modo"], pasta?.id ?? ""); }}>
              <ItemMenu id="caderno" desenho="caderno" nome={t.modos.caderno} ajuda={te.ajuda.caderno} />
              <ItemMenu id="infinito" desenho="quadro" nome={t.modos.infinito} ajuda={te.ajuda.infinito} />
              <ItemMenu id="documento" desenho="papel" nome={t.modos.documento} ajuda={te.ajuda.documento} />
              <ItemMenu id="foto" desenho="foto" nome={t.foto.novo} ajuda={t.foto.novoAjuda} />
              <Separator className="cad-menu-fio" />
              <ItemMenu id="pasta" desenho="organizacao" nome={t.novaPasta} />
            </Menu>
          </Popover>
        </MenuTrigger>
      </Cabeca>

      {parou && !procurando && <ParouAqui caderno={parou} onde={onde[parou.id]} Miniatura={Miniatura} medidaDe={medidaDe} papelDe={papelDe} aoAbrir={() => aoAbrir(parou)} />}

      {cadernos.length === 0 && pastas.length === 0 ? <><p className="estante-vazia">{te.vazia}</p>{temApagados && <button type="button" className="estante-apagados" onClick={aoApagados}>{t.apagados.ver}</button>}</> : (
        <section className="estante-corpo" aria-label={te.titulo}>
          <div className="estante-abas">
            <div className="estante-abas-rolo" role="group" aria-label={te.pastas}>
              <button type="button" className="estante-aba" aria-pressed={!pasta} onClick={() => setPastaId("")}>{te.todos}</button>
              {pastas.map((p) => (
                <button key={p.id} type="button" className="estante-aba" aria-pressed={pasta?.id === p.id} style={{ "--cor-pasta": corDaPasta(p.cor) } as React.CSSProperties} onClick={() => setPastaId(p.id)}>{p.nome}</button>
              ))}
            </div>
            <button type="button" className={procurando ? "cad-b ativo" : "cad-b"} aria-label={t.procurar.todos} title={t.procurar.todos} aria-expanded={procurando} onClick={() => setProcurando(!procurando)}><Nanquim desenho="lupa" className="cad-ic" /></button>
            <MenuTrigger>
              <Button className="cad-b" aria-label={pasta ? te.opcoesPasta(pasta.nome) : te.opcoes}><Nanquim desenho="pontos" className="cad-ic" /></Button>
              <Popover className="menu-popover cad-menu" placement="bottom end">
                <Menu aria-label={pasta ? te.opcoesPasta(pasta.nome) : te.opcoes} onAction={(k) => {
                  if (k === "editar" && pasta) aoEditarPasta(pasta);
                  else if (k === "excluir" && pasta) aoExcluirPasta(pasta);
                  else if (k === "apagados") aoApagados();
                  else if (String(k).startsWith("o:")) setOrdem(String(k).slice(2) as Ordem);
                }}>
                  {pasta && <ItemMenu id="editar" desenho="lapis" nome={te.editarPasta} />}
                  {pasta && <ItemMenu id="excluir" desenho="lixeira" nome={t.pasta.excluir} ajuda={te.excluirPastaAjuda} />}
                  <MenuSection>
                    <Header className="cad-menu-titulo">{te.ordem}</Header>
                    {ORDENS.map((o) => <ItemMenu key={o} id={`o:${o}`} nome={te.ordens[o]} ligado={ordem === o} />)}
                  </MenuSection>
                  <ItemMenu id="apagados" desenho="lixeira" nome={t.apagados.titulo} ajuda={t.apagados.ajuda} />
                </Menu>
              </Popover>
            </MenuTrigger>
          </div>
          {procurando ? (
            <div onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setProcurando(false); } }}><ProcurarNosCadernos cadernos={cadernos} aoIr={aoAchado} aoAbrir={aoAbrir} /></div>
          ) : mostrados.length === 0 ? <p className="estante-vazia">{te.pastaVazia}</p> : (
            <ul className="estante-capas">
              {mostrados.map((c) => (
                <li key={c.id}>
                  <Volume caderno={c} quando={quando(c)} Miniatura={Miniatura} medidaDe={medidaDe} papelDe={papelDe} pastas={pastas} aoAbrir={() => aoAbrir(c)} aoEditar={() => aoEditar(c)} aoExcluir={() => aoExcluir(c)} aoMover={(id) => aoMover(c, id)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

/** Uma linha dos menus da estante: desenho, nome e uma explicação curta. */
function ItemMenu({ id, desenho, nome, ajuda, ligado, marca = te.emUso }: { id: string; desenho?: DesenhoNanquim; nome: string; ajuda?: string; ligado?: boolean; marca?: string }) {
  return (
    <MenuItem id={id} className={ligado ? "menu-item cad-linha ligada" : "menu-item cad-linha"} textValue={ligado ? `${nome}, ${marca}` : nome}>
      {desenho && <Nanquim desenho={desenho} className="cad-ic" />}
      <span><Text slot="label">{nome}</Text>{ajuda && <small><Text slot="description">{ajuda}</Text></small>}</span>
      {ligado && <span className="cad-linha-sim">{marca}</span>}
    </MenuItem>
  );
}

/** Carrega as páginas do caderno e a cena de uma delas (com as imagens). */
function usePaginaDoCaderno(cadernoId: string, escolher: (pgs: PaginaCaderno[]) => PaginaCaderno | undefined) {
  const [dado, setDado] = useState<{ total: number; pagina?: PaginaCaderno; cena?: Cena } | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const mudancas = useMudancas();
  const qual = useRef(escolher);
  qual.current = escolher;
  useEffect(() => {
    let vivo = true;
    api.listarPaginasCaderno(cadernoId).then(async (pgs) => {
      const pagina = qual.current(pgs);
      const cena = pagina ? lerCena(await api.carregarCenaCaderno(pagina.id)) : undefined;
      if (!vivo) return;
      setDado({ total: pgs.length, pagina, cena }); // a capa conta, como no alto do caderno aberto
      const proprio = (pagina?.papel as { anexoId?: string } | null | undefined)?.anexoId;
      for (const id of new Set([...(cena?.elementos ?? []).flatMap((e) => (e.tipo === "imagem" ? [e.anexoId] : [])), ...(proprio ? [proprio] : [])]))
        api.imagemAnexo(id).then((u) => vivo && setUrls((m) => ({ ...m, [id]: u })), () => {});
    }, () => { if (vivo) setDado({ total: 0 }); });
    return () => { vivo = false; };
  }, [cadernoId, mudancas]);
  return { dado, imagemUrl: useCallback((id: string) => urls[id], [urls]) };
}

/** A largura de um elemento na tela (acompanha quando muda). */
function useLargura<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setLargura(el.clientWidth);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, largura };
}

const alturaDaCaixa = { altura: (x: { tamanho: number; texto: string }) => x.tamanho * 1.4 * Math.max(1, x.texto.match(/<(p|br|div|li)\b/gi)?.length ?? 1), largura: (x: { largura: number }) => x.largura };
const limitesDaCena = (els: Cena["elementos"]) => limitesDe(els, alturaDaCaixa.altura, alturaDaCaixa.largura);

/** O pedaço da página em que a pessoa mexeu por último, e o botão de continuar. */
function ParouAqui({ caderno, onde, Miniatura, medidaDe, papelDe, aoAbrir }: { caderno: Caderno; onde: OndeParou; Miniatura: Miniatura; medidaDe: (t: string) => { largura: number; altura: number }; papelDe: (pg: PaginaCaderno) => string; aoAbrir: () => void }) {
  const { dado, imagemUrl } = usePaginaDoCaderno(caderno.id, (pgs) => pgs.find((p) => p.id === onde.pagina) ?? pgs[0]);
  const { ref, largura } = useLargura<HTMLSpanElement>();
  const pg = dado?.pagina;
  // Documento: o texto a partir de onde a pessoa estava.
  const cena = useMemo(() => (caderno.modo === "documento" && dado?.cena?.documento && onde.pos ? { ...dado.cena, documento: aPartirDe(dado.cena.documento, onde.pos) } : dado?.cena), [caderno.modo, dado, onde.pos]);
  const recorte = useMemo(() => {
    if (!pg || !largura) return null;
    const med = medidaLarga(pg, medidaDe), alt = ref.current?.clientHeight ?? 220;
    const els = dado?.cena?.elementos ?? [];
    // Quadro: o pedaço que estava na tela.
    const v = caderno.modo === "infinito" ? onde.vista : undefined;
    if (v) { const k = largura / v.w; return { k: med.largura * k, x: v.x * k, y: (v.y + v.h / 2) * k - alt / 2 }; }
    const fim = limitesDaCena(els.slice(-14)), tudo = limitesDaCena(els);
    // Folha: na largura toda. Quadro sem fim: aproxima até o que há nele.
    const k = caderno.modo === "infinito" && tudo ? Math.min(1, Math.max(0.25, largura / Math.max(tudo.largura + 160, 700))) : largura / med.largura;
    const y = fim ? (fim.y + fim.altura / 2) * k - alt / 2 : 0, x = caderno.modo === "infinito" && tudo ? (tudo.x + tudo.largura / 2) * k - largura / 2 : 0;
    return { k: med.largura * k, x: Math.max(0, Math.min(x, med.largura * k - largura)), y: Math.max(0, Math.min(y, med.altura * k - alt)) };
  }, [pg, dado, largura, medidaDe, caderno.modo, onde.vista, ref]);
  const lugar = caderno.modo === "caderno" || (caderno.modo === "documento" && onde.total > 1) ? te.pagina(onde.n, quandoFoi(onde.quando)) : `${caderno.modo === "infinito" ? te.quadro : te.documento}, ${quandoFoi(onde.quando)}`;
  return (
    <button type="button" className="estante-parou" onClick={aoAbrir}>
      <span className="estante-parou-texto">
        <small>{te.parou}</small>
        <strong>{caderno.nome}</strong>
        <small>{lugar}</small>
        <span className="estante-continuar">{te.continuar}</span>
      </span>
      <span ref={ref} className="estante-parou-folha" aria-hidden="true" style={pg ? { background: papelDe(pg) } : undefined}>
        {pg && recorte && <span style={{ transform: `translate(${-recorte.x}px, ${-recorte.y}px)` }}><Miniatura pagina={pg} cena={cena} imagemUrl={imagemUrl} largura={recorte.k} /></span>}
      </span>
    </button>
  );
}

/** Um caderno, quadro ou documento na estante, com o pé e o menu. */
function Volume({ caderno: c, quando, Miniatura, medidaDe, papelDe, pastas, aoAbrir, aoEditar, aoExcluir, aoMover }: {
  caderno: Caderno; quando: number; Miniatura: Miniatura; medidaDe: (t: string) => { largura: number; altura: number }; papelDe: (pg: PaginaCaderno) => string; pastas: PastaCaderno[];
  aoAbrir: () => void; aoEditar: () => void; aoExcluir: () => void; aoMover: (pastaId: string) => void;
}) {
  const { dado, imagemUrl } = usePaginaDoCaderno(c.id, (pgs) => pgs[0]);
  const { ref, largura } = useLargura<HTMLButtonElement>();
  const pg = dado?.pagina;
  const solta = c.modo !== "caderno";
  const capaPg = (pg?.papel as { capa?: CapaPintada } | null | undefined)?.capa;
  // A pessoa escreveu ou desenhou na capa: mostra a capa dela, e o nome vai para o pé.
  const daPessoa = !solta && ((capaNaPagina(c.capaCena) && !!capaPg && !!dado?.cena && !capaIntocada(dado.cena, c.nome)) || (!capaNaPagina(c.capaCena) && temCapaCena(c.capaCena)));
  const capa: CapaPintada = capaPg ?? c.capa;
  const total = dado?.total ?? 0;
  const info = `${c.modo === "infinito" ? te.quadro : c.modo === "documento" ? te.documento : te.paginas(total)}, ${quandoFoi(quando)}`;
  let dentro: React.ReactNode = null;
  if (solta && pg && largura) {
    const med = medidaLarga(pg, medidaDe);
    const tudo = c.modo === "infinito" ? limitesDaCena(dado?.cena?.elementos ?? []) : null;
    // Quadro: o que há nele. Documento: a folha sem as margens largas, para o texto aparecer.
    const k = tudo ? Math.min(0.6, largura / (tudo.largura + 80)) : largura / (med.largura * 0.6);
    const [dx, dy] = tudo ? [tudo.x - 40, tudo.y - 40] : c.modo === "documento" ? [med.largura * 0.055, med.altura * 0.03] : [0, 0];
    dentro = <span className="estante-solta-folha" style={{ transform: `translate(${-dx * k}px, ${-dy * k}px)` }}><Miniatura pagina={pg} cena={dado?.cena} imagemUrl={imagemUrl} largura={med.largura * k} /></span>;
  }
  return (
    <div className="estante-item">
      <button ref={ref} type="button" className={solta ? "estante-capa solta" : "estante-capa"} style={{ "--grossura": `${Math.min(9, 2.5 + total / 5)}px` } as React.CSSProperties} aria-label={`${t.abrir}: ${c.nome}`} onClick={aoAbrir}>
        {!solta && <span className="estante-miolo" aria-hidden="true" />}
        {solta ? (
          <span className="estante-pano" style={pg ? { background: papelDe(pg) } : undefined}>{dentro}<b style={estiloCapa(c.capa)}>{c.nome}</b></span>
        ) : daPessoa ? (
          <span className="estante-pano" style={estiloCapa(capa)}>
            {capaNaPagina(c.capaCena) ? (pg && largura > 0 && <Miniatura pagina={pg} cena={dado?.cena} imagemUrl={imagemUrl} largura={largura} />) : <RenderCapaCena cena={lerCenaCapa(c.capaCena)} />}
          </span>
        ) : (
          <span className="estante-pano" style={estiloCapa(capa)}><PanoCapa desenho={capa.tipo !== "cor" ? "" : capa.desenho ?? motivoDe(c.id)} /><b style={letraDaEtiqueta(c.nome)}>{c.nome}</b></span>
        )}
      </button>
      <div className="estante-pe">
        <span>{daPessoa && <strong>{c.nome}</strong>}{info}</span>
        <MenuTrigger>
          <Button className="cad-b" aria-label={te.opcoesCaderno(c.nome)}><Nanquim desenho="pontos" className="cad-ic" /></Button>
          <Popover className="menu-popover cad-menu" placement="bottom end">
            <Menu aria-label={te.opcoesCaderno(c.nome)} onAction={(k) => {
              if (k === "abrir") aoAbrir(); else if (k === "editar") aoEditar(); else if (k === "excluir") aoExcluir();
              else if (String(k).startsWith("p:")) aoMover(String(k).slice(2));
            }}>
              <ItemMenu id="abrir" desenho="caderno" nome={t.abrir} />
              <ItemMenu id="editar" desenho="lapis" nome={c.modo === "caderno" ? te.editar : te.editarNome} />
              <ItemMenu id="excluir" desenho="lixeira" nome={te.apagar} />
              {pastas.length > 0 && (
                <MenuSection>
                  <Header className="cad-menu-titulo">{te.pasta}</Header>
                  {[{ id: "", nome: te.semPasta }, ...pastas].map((p) => <ItemMenu key={p.id || "fora"} id={`p:${p.id}`} nome={p.nome} marca={te.estaAqui} ligado={(pastas.some((x) => x.id === c.pastaId) ? c.pastaId : "") === p.id} />)}
                </MenuSection>
              )}
            </Menu>
          </Popover>
        </MenuTrigger>
      </div>
    </div>
  );
}
