// A palavra que a IA leu de uma foto sem ter certeza: fica em amarelo no texto e sabe em
// que foto e em que pedaço dela está, para a pessoa comparar.
import { Mark, mergeAttributes } from "@tiptap/core";

export const Duvida = Mark.create({
  name: "duvida",
  inclusive: false, // escrever depois dela não continua em amarelo
  addAttributes() {
    return {
      foto: { default: "", parseHTML: (e) => e.getAttribute("data-foto") ?? "", renderHTML: (a) => ({ "data-foto": a.foto }) },
      caixa: { default: "", parseHTML: (e) => e.getAttribute("data-caixa") ?? "", renderHTML: (a) => ({ "data-caixa": a.caixa }) },
    };
  },
  // Antes do marca-texto, que também é <mark>.
  parseHTML() { return [{ tag: "mark[data-duvida]", priority: 60 }]; },
  renderHTML({ HTMLAttributes }) { return ["mark", mergeAttributes({ class: "duvida-foto", "data-duvida": "" }, HTMLAttributes), 0]; },
});
