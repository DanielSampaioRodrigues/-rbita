import { api } from "../api";
import { textos } from "../textos/pt-BR";
import { mostrarRecado } from "./Recado";

/** Abre um endereço no navegador. Se não abrir, diz e mostra o endereço: um botão nunca fica mudo. */
export function abrirLink(url: string): void {
  api.abrirEndereco(url).catch((e) => {
    console.error("Órbita: não abriu o link", e);
    mostrarRecado(textos.comum.linkNaoAbriu(url.length > 60 ? new URL(url).hostname : url));
  });
}

/**
 * Um link tocado em qualquer texto (resposta da IA, anotação, caixa do caderno) abre no
 * navegador, e o Órbita continua onde estava. Onde se escreve, o toque simples põe o cursor;
 * para abrir, Ctrl (ou Cmd) com o clique, como no Word.
 */
export function cuidarDosLinks(janela: Window = window): () => void {
  const aoClicar = (ev: MouseEvent) => {
    if (ev.button > 1) return;
    const a = ev.target instanceof Element ? ev.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!a || !/^https?:\/\//i.test(a.getAttribute("href") ?? "")) return;
    ev.preventDefault();
    if (a.isContentEditable && !ev.ctrlKey && !ev.metaKey) return;
    ev.stopPropagation();
    abrirLink(a.href);
  };
  janela.addEventListener("click", aoClicar, true);
  janela.addEventListener("auxclick", aoClicar, true);
  return () => {
    janela.removeEventListener("click", aoClicar, true);
    janela.removeEventListener("auxclick", aoClicar, true);
  };
}
