// A fita de estudo no texto: o trecho fica coberto e um toque mostra. Só a marca vai para o
// texto guardado; o que está à vista agora fica no editor. Fora dele (PDF, Word, miniaturas),
// o texto aparece normal.
import { Mark, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Node as No } from "@tiptap/pm/model";
import { ouvirTodas } from "../fita";

declare module "@tiptap/core" {
  interface Commands<ReturnType> { coberto: { alternarCoberto: () => ReturnType } }
}

export interface Trecho { from: number; to: number }
/** Os trechos cobertos do texto (pedaços vizinhos, como um negrito no meio, contam como um só). */
export function trechosCobertos(doc: No): Trecho[] {
  const l: Trecho[] = [];
  doc.descendants((no, pos) => {
    if (!no.isText || !no.marks.some((m) => m.type.name === "coberto")) return;
    const ult = l[l.length - 1];
    if (ult && ult.to === pos) ult.to = pos + no.nodeSize; else l.push({ from: pos, to: pos + no.nodeSize });
  });
  return l;
}

type Pedido = { alternar: number } | { todas: boolean };
interface Estado { vistas: number[]; deco: DecorationSet }
const chave = new PluginKey<Estado>("coberto");

export const Coberto = Mark.create({
  name: "coberto",
  inclusive: false,
  parseHTML() { return [{ tag: "span[data-coberto]", priority: 60 }]; },
  renderHTML({ HTMLAttributes }) { return ["span", mergeAttributes({ "data-coberto": "" }, HTMLAttributes), 0]; },
  addCommands() { return { alternarCoberto: () => ({ commands }) => commands.toggleMark(this.name) }; },
  addProseMirrorPlugins() {
    const montar = (doc: No, vistas: number[], de: number, ate: number): Estado => ({
      vistas,
      // Com o cursor (ou a seleção) dentro, o trecho aparece: ninguém escreve às cegas.
      deco: DecorationSet.create(doc, trechosCobertos(doc).map((t) => Decoration.inline(t.from, t.to, { class: vistas.includes(t.from) || (de < t.to && ate > t.from) ? "fita-texto vista" : "fita-texto" }))),
    });
    const tocar = (view: EditorView, alvo: EventTarget | null): boolean => {
      const el = alvo instanceof HTMLElement ? alvo.closest("[data-coberto]") : null;
      if (!el || !view.dom.contains(el)) return false;
      const pos = view.posAtDOM(el, 0), t = trechosCobertos(view.state.doc).find((x) => pos >= x.from && pos <= x.to);
      if (!t) return false;
      view.dispatch(view.state.tr.setMeta(chave, { alternar: t.from } satisfies Pedido).setMeta("addToHistory", false));
      return true;
    };
    return [new Plugin<Estado>({
      key: chave,
      state: {
        init: (_c, s) => montar(s.doc, [], 0, 0),
        apply(tr, antes, _velho, novo) {
          const p = tr.getMeta(chave) as Pedido | undefined;
          if (!p && !tr.docChanged && !tr.selectionSet) return antes;
          let vistas = tr.docChanged ? antes.vistas.map((v) => tr.mapping.map(v, 1)) : antes.vistas;
          if (p && "todas" in p) vistas = p.todas ? trechosCobertos(novo.doc).map((t) => t.from) : [];
          else if (p) vistas = vistas.includes(p.alternar) ? vistas.filter((v) => v !== p.alternar) : [...vistas, p.alternar];
          return montar(novo.doc, vistas, novo.selection.from, novo.selection.to);
        },
      },
      props: {
        decorations: (s) => chave.getState(s)?.deco,
        handleDOMEvents: {
          // Coberto: o toque só mostra (no iPad, o teclado não sobe). À vista: quem está escrevendo
          // põe o cursor ali; quem está só lendo cobre de novo.
          mousedown: (view: EditorView, ev: MouseEvent) => {
            const el = ev.target instanceof HTMLElement ? ev.target.closest(".fita-texto") : null;
            if (!el || (el.classList.contains("vista") && view.hasFocus())) return false;
            if (!tocar(view, ev.target)) return false;
            ev.preventDefault();
            return true;
          },
          "fita-toque": (view: EditorView, ev: Event) => tocar(view, ev.target),
        } as never,
      },
      view: (view) => ({
        destroy: ouvirTodas((todas) => { if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(chave, { todas } satisfies Pedido).setMeta("addToHistory", false)); }),
      }),
    })];
  },
});
