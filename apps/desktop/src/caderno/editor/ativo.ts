// O texto que está sendo escrito no caderno, para o Desfazer da margem valer para ele.
import type { Editor } from "@tiptap/react";
import { useSyncExternalStore } from "react";

interface Ativo { editor: Editor; desfazer: boolean; refazer: boolean }
let atual: Ativo | null = null;
const ouvintes = new Set<() => void>();

export function avisarTextoAtivo(editor: Editor | null, desfazer = false, refazer = false) {
  if (editor ? atual?.editor === editor && atual.desfazer === desfazer && atual.refazer === refazer : !atual) return;
  atual = editor && { editor, desfazer, refazer };
  ouvintes.forEach((f) => f());
}
export const useTextoAtivo = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => atual, () => null);

/** Desfaz ou refaz no texto em edição. Devolve false se não há texto aberto ou nada a fazer nele. */
export function andarNoTexto(passo: -1 | 1): boolean {
  if (!atual || atual.editor.isDestroyed || !(passo < 0 ? atual.desfazer : atual.refazer)) return false;
  const c = atual.editor.chain().focus();
  return passo < 0 ? c.undo().run() : c.redo().run();
}
