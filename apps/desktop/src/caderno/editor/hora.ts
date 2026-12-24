// A hora em que cada parágrafo foi escrito durante uma aula gravada (`data-em`, em ms).
// Tocar no parágrafo leva ao som daquele momento. Fora de uma gravação, nada é marcado.
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Editor } from "@tiptap/core";
import { useEffect } from "react";
import { horaDaAula } from "../aula/gravador";
import { assinarTocador, corteAgora, depoisDoCorte, tocadorAgora } from "../aula/tocador";

const chave = new PluginKey<number>("horaDaEscrita");

/** Enquanto a aula toca, o que ainda não foi escrito fica mais claro. 0 = tudo normal. */
export function mostrarAteAHora(view: EditorView, corte: number): void {
  if (chave.getState(view.state) === corte) return;
  view.dispatch(view.state.tr.setMeta(chave, corte).setMeta("addToHistory", false));
}

export const HoraDaEscrita = Extension.create({
  name: "horaDaEscrita",
  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading"],
      attributes: {
        em: {
          default: null,
          keepOnSplit: false,
          parseHTML: (el: HTMLElement) => { const n = Number(el.getAttribute("data-em")); return n > 0 ? n : null; },
          renderHTML: (a: { em?: number | null }) => (a.em ? { "data-em": String(a.em) } : {}),
        },
      },
    }];
  },
  addProseMirrorPlugins() {
    return [new Plugin<number>({
      key: chave,
      state: { init: () => 0, apply: (tr, v) => { const m = tr.getMeta(chave) as number | undefined; return m ?? v; } },
      props: {
        decorations: (state) => {
          const corte = chave.getState(state);
          if (!corte) return null;
          const d: Decoration[] = [];
          state.doc.descendants((no, pos) => {
            if (!no.isTextblock) return true;
            if (depoisDoCorte(Number(no.attrs.em) || undefined, corte)) d.push(Decoration.node(pos, pos + no.nodeSize, { class: "aula-depois" }));
            return false;
          });
          return DecorationSet.create(state.doc, d);
        },
      },
      appendTransaction: (trs, _antes, depois) => {
        const em = horaDaAula();
        if (em === null || !trs.some((tr) => tr.docChanged)) return null;
        // Onde o texto mudou, nas posições de agora.
        const faixas: [number, number][] = [];
        trs.forEach((tr, i) => tr.mapping.maps.forEach((m, k) => m.forEach((_a, _b, de, ate) => {
          let a = tr.mapping.slice(k + 1).map(de, -1), b = tr.mapping.slice(k + 1).map(ate, 1);
          for (const t of trs.slice(i + 1)) { a = t.mapping.map(a, -1); b = t.mapping.map(b, 1); }
          faixas.push([a, b]);
        })));
        const tr = depois.tr;
        for (const [a, b] of faixas) {
          depois.doc.nodesBetween(Math.max(0, a), Math.min(b, depois.doc.content.size), (no, pos) => {
            if (!no.isTextblock) return true;
            // Só conta se entrou alguma coisa dentro dele (Enter no fim de um parágrafo não é escrever nele).
            const entrou = Math.min(b, pos + 1 + no.content.size) > Math.max(a, pos + 1);
            if (entrou && no.type.spec.attrs && "em" in no.type.spec.attrs && !no.attrs.em) tr.setNodeAttribute(pos, "em", em);
            return false;
          });
        }
        return tr.docChanged ? tr.setMeta("addToHistory", false) : null;
      },
    })];
  },
});

/** Liga o texto na tela ao som que está tocando. */
export function useTextoComAula(editor: Editor | null): void {
  useEffect(() => {
    if (!editor) return;
    const ver = () => {
      if (editor.isDestroyed) return;
      const e = tocadorAgora(), horas: number[] = [];
      if (e?.tocando) editor.state.doc.descendants((no) => { if (no.isTextblock && no.attrs.em) horas.push(Number(no.attrs.em)); return !no.isTextblock; });
      mostrarAteAHora(editor.view, corteAgora(e, horas));
    };
    ver();
    return assinarTocador(ver);
  }, [editor]);
}
