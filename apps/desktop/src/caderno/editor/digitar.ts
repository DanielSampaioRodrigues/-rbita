// O que faz a digitação ser previsível, no documento, na página de texto e nas caixas:
//  - Tab recua (e não joga o cursor para fora do texto); Esc e depois Tab sai do texto;
//  - Desfazer volta um pedaço de cada vez, e não tudo o que foi escrito sem parar;
//  - listas só começam com "- ", "* ", "1. " e "a) " (um ano no começo da frase, "1984. ",
//    não vira lista; "> 5" não vira citação);
//  - colar traz o texto limpo: fica com a letra do documento e guarda negrito, itálico,
//    títulos, listas (também as do Word), tabelas, links e imagens.
import { Extension, InputRule, wrappingInputRule } from "@tiptap/core";
import { Blockquote } from "@tiptap/extension-blockquote";
import { BulletList, OrderedList } from "@tiptap/extension-list";
import { Typography } from "@tiptap/extension-typography";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { limparColado } from "./colar";

/** Listas: "- " e "* " abrem a de marcadores ("+ 5 graus" fica como está). */
export const ListaMarcadores = BulletList.extend({
  addInputRules() { return [wrappingInputRule({ find: /^\s*([-*])\s$/, type: this.type })]; },
});
/** "1. " ou "1) " abre a numerada; "a) " abre a de alíneas (a, b, c), como pede a ABNT. */
export const ListaNumerada = OrderedList.extend({
  addInputRules() {
    return [
      wrappingInputRule({ find: /^\s*1[.)]\s$/, type: this.type }),
      wrappingInputRule({ find: /^\s*a\)\s$/, type: this.type, getAttributes: () => ({ type: "a" }) }),
    ];
  },
});
/** Citação só pelo botão ou pelo estilo: "> 5 anos" é texto comum. */
export const Citacao = Blockquote.extend({ addInputRules() { return []; } });

/** Aspas curvas, travessão e reticências. Sem frações (1/2 é uma data), sem × e sem ©
 *  (em português, "(c)" é um item de lista). */
export const Tipografia = Typography.configure({
  oneHalf: false, oneQuarter: false, threeQuarters: false, multiplication: false,
  copyright: false, trademark: false, registeredTrademark: false, servicemark: false,
  superscriptTwo: false, superscriptThree: false, notEqual: false, plusMinus: false, laquo: false, raquo: false,
});

const FIM_DE_FRASE = /[.!?:;…]$/;
/** Letras seguidas até o desfazer guardar um ponto de parada (numa palavra nova). */
const PEDACO = 24;

export const Digitar = Extension.create({
  name: "digitar",
  priority: 90, // depois das listas e das tabelas, que têm o seu próprio Tab
  addInputRules() {
    // Travessão de diálogo: "-- " no começo da linha vira "— ".
    return [new InputRule({ find: /^--\s$/, handler: ({ state, range }) => { state.tr.insertText("— ", range.from, range.to); } })];
  },
  addKeyboardShortcuts() {
    const recuar = (passo: 1 | -1) => {
      const e = this.editor;
      const { $from, $to, empty } = e.state.selection;
      const varios = !empty && !$from.sameParent($to);
      const tr = e.state.tr;
      let mudou = false;
      e.state.doc.nodesBetween($from.pos, $to.pos, (no, pos) => {
        if (no.type.name !== "paragraph" && no.type.name !== "heading") return true;
        const atual = Number(no.attrs.recuo) || 0;
        const novo = Math.max(0, Math.min(8, atual + passo));
        if (novo !== atual) { tr.setNodeMarkup(pos, undefined, { ...no.attrs, recuo: novo }); mudou = true; }
        return false;
      });
      if (mudou) e.view.dispatch(tr.scrollIntoView());
      return mudou || varios;
    };
    return {
      Tab: () => {
        if (sair.has(this.editor.view)) return false;
        const { $from, $to, empty } = this.editor.state.selection;
        // No começo do parágrafo (ou com vários escolhidos): recua. No meio: um espaço largo.
        if (!$from.sameParent($to) || (empty && $from.parentOffset === 0)) { recuar(1); return true; }
        return this.editor.commands.insertContent("\u2003");
      },
      "Shift-Tab": () => {
        if (sair.has(this.editor.view)) return false;
        recuar(-1);
        return true;
      },
      // No começo de um parágrafo recuado, apagar tira o recuo antes de juntar as linhas.
      Backspace: () => {
        const { empty, $from } = this.editor.state.selection;
        if (!empty || $from.parentOffset > 0 || !$from.parent.attrs.recuo || $from.depth > 1) return false;
        recuar(-1);
        return true;
      },
    };
  },
  addProseMirrorPlugins() {
    let seguidas = 0;
    const parar = (view: EditorView) => { seguidas = 0; view.dispatch(closeHistory(view.state.tr)); };
    return [
      new Plugin({
        key: new PluginKey("digitar"),
        props: {
          transformPastedHTML: limparColado,
          handleDOMEvents: {
            keydown: (view, ev) => {
              // Esc e depois Tab: sai do texto pelo teclado (ninguém fica preso).
              if (ev.key === "Escape") sair.add(view);
              else if (ev.key !== "Tab" && ev.key !== "Shift") sair.delete(view);
              if (ev.key === "Enter" && !ev.isComposing) parar(view);
              return false;
            },
            blur: (view) => { sair.delete(view); return false; },
            beforeinput: (view, ev) => {
              const e = ev as InputEvent;
              if (e.isComposing || view.composing || !e.inputType.startsWith("insertText") || !e.data) return false;
              seguidas += e.data.length;
              const { $from, empty } = view.state.selection;
              const antes = $from.parent.textBetween(Math.max(0, $from.parentOffset - 3), $from.parentOffset, undefined, " ");
              const palavraNova = /\s$/.test(antes) && !/\s/.test(e.data);
              if (!empty || (palavraNova && (seguidas >= PEDACO || FIM_DE_FRASE.test(antes.trimEnd())))) parar(view);
              return false;
            },
          },
        },
      }),
    ];
  },
});
/** Editores em que a última tecla foi Esc (o Tab seguinte sai do texto). */
const sair = new WeakSet<EditorView>();
