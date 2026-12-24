// A IA no documento de texto: o balão com o pedido e o aviso do que ela mudou.
import type { Editor } from "@tiptap/core";
import { useEffect, useRef, useState } from "react";
import { api, type EstadoIa } from "../../api";
import { useDitar } from "../../ditado/Ditar";
import { textos } from "../../textos/pt-BR";
import { iaDoCaderno } from "../iaModelo";
import { Balao, LinhaBalao, useBalao, type LadoMargem } from "../Margem";
import { htmlDaIa } from "../PainelIa";
import { aceitarMexida, blocosDoTexto, desfazerMexida, mexerNoTexto, ondeMexeu, repartir, temMexida } from "./mexer";

const t = textos.caderno.iaTexto;
const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));
export type ModoTexto = "rever" | "simples" | "livre";
/** Rever e simplificar vão aos pedaços: a resposta cabe, e a pessoa vê andando. */
const PEDACO = 12_000;
type Aviso = { fase: "lendo"; parte: number; partes: number } | { fase: "feito"; mudados: number; recusados: number } | { fase: "resposta"; html: string } | { fase: "erro"; texto: string };

export function useIaNoTexto({ editor, aoFoto, aoReferencia, irAte }: { editor: Editor | null; aoFoto: () => void; aoReferencia: () => void; /** Leva a tela até uma posição do texto. */ irAte: (pos: number) => void }) {
  const { aberto, abrir, fechar } = useBalao<"ia">();
  const [ia, setIa] = useState<EstadoIa | null | undefined>(undefined);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const vez = useRef(0), visto = useRef(-1);
  useEffect(() => { if (aberto) api.estadoIa().then(setIa, () => setIa(null)); }, [aberto]);
  // Ctrl+Z trouxe tudo de volta: o aviso não tem mais o que dizer.
  useEffect(() => {
    if (!editor || aviso?.fase !== "feito") return;
    const ver = () => { if (!temMexida(editor.state)) setAviso(null); };
    editor.on("transaction", ver);
    return () => { editor.off("transaction", ver); };
  }, [editor, aviso]);
  useEffect(() => () => { vez.current++; }, [editor]);

  const pedir = async (modo: ModoTexto, pedido = "") => {
    if (!editor) return;
    const minha = ++vez.current, { from, to, empty } = editor.state.selection;
    fechar();
    if (temMexida(editor.state)) aceitarMexida(editor);
    const blocos = empty ? blocosDoTexto(editor.state.doc) : blocosDoTexto(editor.state.doc, from, to);
    const comTexto = blocos.some((b) => b.html.replace(/<[^>]+>/g, "").trim());
    if (modo !== "livre" && !comTexto) { setAviso({ fase: "erro", texto: t.vazio }); return; }
    const partes = modo === "livre" ? [blocos] : repartir(blocos, PEDACO);
    // Enquanto a IA lê, a pessoa pode continuar digitando: os lugares andam junto.
    const levar = ({ transaction }: { transaction: { mapping: { map: (p: number, lado?: number) => number }; docChanged: boolean } }) => { if (transaction.docChanged) for (const b of blocos) b.pos = transaction.mapping.map(b.pos, 1); };
    editor.on("transaction", levar);
    let mudados = 0, recusados = 0, fala = "";
    try {
      for (const [i, parte] of partes.entries()) {
        setAviso({ fase: "lendo", parte: i + 1, partes: partes.length });
        const r = await api.mexerDocumentoIa(modo, pedido, parte.map((b) => b.html));
        if (minha !== vez.current || editor.isDestroyed) return;
        const f = mexerNoTexto(editor, parte, r.blocos, mudados > 0);
        mudados += f.mudados; recusados += f.recusados;
        if (r.resposta) fala = r.resposta;
      }
      visto.current = -1;
      setAviso(mudados ? { fase: "feito", mudados, recusados } : fala && modo === "livre" ? { fase: "resposta", html: htmlDaIa(fala) } : { fase: "feito", mudados: 0, recusados });
    } catch (e) {
      if (minha !== vez.current) return;
      // O que já entrou de um documento em partes continua, e pode ser desfeito.
      setAviso({ fase: "erro", texto: mudados ? t.parouNoMeio(mensagem(e)) : mensagem(e) });
    } finally {
      editor.off("transaction", levar);
    }
  };
  const parar = () => { vez.current++; setAviso(editor && temMexida(editor.state) ? { fase: "feito", mudados: ondeMexeu(editor).length, recusados: 0 } : null); };
  const dispensar = () => { if (editor && temMexida(editor.state)) aceitarMexida(editor); setAviso(null); };
  const desfazer = () => { if (editor) desfazerMexida(editor); setAviso(null); };
  const ver = () => { if (!editor) return; const l = ondeMexeu(editor); if (!l.length) return; visto.current = (visto.current + 1) % l.length; irAte(l[visto.current] + 1); };
  const quem = iaDoCaderno(ia ?? null);
  // Aberto pela barrinha do trecho: não cobre nem ela nem o que foi escolhido.
  const trecho = () => {
    const r = aberto?.de.closest(".menu-flutuante")?.getBoundingClientRect();
    if (!r || !editor) return null;
    try {
      const { from, to } = editor.state.selection, a = editor.view.coordsAtPos(from), b = editor.view.coordsAtPos(to, -1);
      return { left: r.left, right: r.right, top: Math.min(r.top, a.top), bottom: Math.max(r.bottom, b.bottom) };
    } catch { return r; }
  };

  const tela = (lado: LadoMargem) => (
    <>
      {aberto && editor && (
        <Balao aberto={aberto} lado={aberto.de.closest(".menu-flutuante") ? "cima" : lado} rotulo={t.titulo} className="ia-balao" evitar={aberto.de.closest(".menu-flutuante") ? trecho : undefined} aoFechar={fechar}>
          <h2>{t.titulo}</h2>
          <Pedido desligado={!quem} aoPedir={(p) => void pedir("livre", p)} />
          <p className="cad-ajuda">{ia === undefined || quem ? (editor.state.selection.empty ? t.valeTudo : t.valeTrecho) : t.semIa}</p>
          <div className="cad-lista">
            <LinhaBalao desenho="papel" nome={t.rever} ajuda={t.reverAjuda} desligado={!quem} aoTocar={() => void pedir("rever")} />
            <LinhaBalao desenho="texto" nome={t.simples} ajuda={t.simplesAjuda} desligado={!quem} aoTocar={() => void pedir("simples")} />
            <LinhaBalao desenho="citar" nome={t.referencia} ajuda={t.referenciaAjuda} aoTocar={() => { fechar(); aoReferencia(); }} />
            <LinhaBalao desenho="foto" nome={t.foto} ajuda={t.fotoAjuda} aoTocar={() => { fechar(); aoFoto(); }} />
          </div>
        </Balao>
      )}
      {aviso && (
        <div className="cad-dica foto-aviso ia-aviso" role="status">
          {aviso.fase === "resposta" ? <div className="ia-aviso-resposta" dangerouslySetInnerHTML={{ __html: aviso.html }} />
            : <p>{aviso.fase === "lendo" ? t.lendo(aviso.parte, aviso.partes) : aviso.fase === "erro" ? aviso.texto : t.feito(aviso.mudados, aviso.recusados)}</p>}
          <div>
            {aviso.fase === "lendo" && <button type="button" className="cad-dica-ok" onClick={parar}>{t.parar}</button>}
            {aviso.fase === "feito" && aviso.mudados > 0 && <>
              <button type="button" className="cad-dica-ok" onClick={ver}>{t.ver}</button>
              <button type="button" className="cad-dica-ok" onClick={desfazer}>{t.desfazer}</button>
            </>}
            {aviso.fase === "erro" && editor && temMexida(editor.state) && <button type="button" className="cad-dica-ok" onClick={desfazer}>{t.desfazer}</button>}
            {aviso.fase === "resposta" && <button type="button" className="cad-dica-ok" onClick={() => { editor?.chain().focus().insertContent(aviso.html).run(); setAviso(null); }}>{t.porNoTexto}</button>}
            {aviso.fase !== "lendo" && <button type="button" className="cad-dica-ok" onClick={dispensar}>{aviso.fase === "feito" && aviso.mudados ? t.bom : textos.comum.fechar}</button>}
          </div>
        </div>
      )}
    </>
  );
  return { margem: { aberta: !!aberto, aoTocar: (e: React.MouseEvent<HTMLElement>) => abrir("ia", e) }, tela };
}

function Pedido({ desligado, aoPedir }: { desligado: boolean; aoPedir: (p: string) => void }) {
  const [texto, setTexto] = useState("");
  const ditar = useDitar(texto, setTexto, !desligado);
  const enviar = () => { if (texto.trim() && !desligado) aoPedir(texto.trim()); };
  return (
    <form className="ia-pedido" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <div>
        <textarea data-foco rows={2} maxLength={2000} value={texto} disabled={desligado} placeholder={t.campo} aria-label={t.campoRotulo} spellCheck lang="pt-BR"
          onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { ditar.aoTeclar(e); if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
        {ditar.botao}
        <button type="submit" className="botao principal" disabled={desligado || !texto.trim()}>{t.pedir}</button>
      </div>
      {ditar.situacao}
    </form>
  );
}
