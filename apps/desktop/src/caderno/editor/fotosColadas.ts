// Fotos no texto: colar (Ctrl + V) e arrastar para dentro, no documento, na página de texto
// e nas caixas. A foto entra reduzida e fica guardada no próprio texto. Texto copiado de um
// site traz as imagens dele: elas são buscadas e guardadas também, para não depender da
// internet nem avisar o site toda vez que a página abre.
import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { api } from "../../api";
import { mostrarRecado } from "../../app/Recado";
import { textos } from "../../textos/pt-BR";

const LARGURA_MAXIMA = 1400;

/** Só a foto (sem texto em volta) no que foi copiado: é o que o navegador põe junto da imagem. */
export function soTemImagem(html: string): boolean {
  const d = new DOMParser().parseFromString(html, "text/html");
  return !!d.body.querySelector("img") && !(d.body.textContent ?? "").trim();
}

/** Reduz a foto para o texto. Fundo transparente continua transparente (em JPEG, ele ficaria preto). */
export async function fotoParaTexto(endereco: string, maximo = LARGURA_MAXIMA): Promise<string> {
  const img = new Image();
  img.src = endereco;
  await img.decode();
  const escala = Math.min(1, maximo / Math.max(img.naturalWidth, img.naturalHeight));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(img.naturalWidth * escala));
  tela.height = Math.max(1, Math.round(img.naturalHeight * escala));
  const g = tela.getContext("2d")!;
  g.drawImage(img, 0, 0, tela.width, tela.height);
  const pontos = g.getImageData(0, 0, tela.width, tela.height).data;
  for (let i = 3; i < pontos.length; i += 4) if (pontos[i] < 250) return tela.toDataURL("image/png");
  return tela.toDataURL("image/jpeg", 0.85);
}

const semExtensao = (nome: string) => nome.replace(/\.[^.]+$/, "");

/** Põe as fotos no texto, todas de uma vez (um só Desfazer), no cursor ou no lugar pedido. */
export async function porFotos(editor: Editor, fotos: { url: string; nome: string }[], lugar?: number): Promise<void> {
  const nos: { type: "image"; attrs: { src: string; alt: string } }[] = [];
  let falhou = false;
  for (const f of fotos) {
    try { nos.push({ type: "image", attrs: { src: await fotoParaTexto(f.url), alt: semExtensao(f.nome) } }); } catch { falhou = true; }
  }
  if (nos.length && !editor.isDestroyed) {
    const { from, to } = editor.state.selection;
    const fim = editor.state.doc.content.size;
    editor.chain().focus().insertContentAt(lugar === undefined ? { from, to } : Math.min(lugar, fim), nos).run();
  }
  if (falhou) mostrarRecado(textos.caderno.fotosColadas.naoAbriu);
}

async function porArquivos(editor: Editor, arquivos: File[], lugar?: number) {
  const fotos = arquivos.map((f) => ({ url: URL.createObjectURL(f), nome: f.name === "image.png" ? "" : f.name }));
  try { await porFotos(editor, fotos, lugar); } finally { fotos.forEach((f) => URL.revokeObjectURL(f.url)); }
}

const deFora = (editor: Editor) => {
  const achadas = new Set<string>();
  editor.state.doc.descendants((n) => { if (n.type.name === "image" && /^https?:/i.test(String(n.attrs.src))) achadas.add(String(n.attrs.src)); });
  return achadas;
};

/** Busca as imagens que vieram de um site e guarda no texto. */
async function guardarAsDeFora(editor: Editor, antes: Set<string>) {
  let ficaram = 0;
  for (const src of deFora(editor)) {
    if (antes.has(src)) continue;
    try {
      const guardada = await fotoParaTexto(await api.baixarImagem(src.replace(/^http:/i, "https:")));
      if (editor.isDestroyed) return;
      const tr = editor.state.tr.setMeta("addToHistory", false);
      editor.state.doc.descendants((n, pos) => { if (n.type.name === "image" && n.attrs.src === src) tr.setNodeAttribute(pos, "src", guardada); });
      editor.view.dispatch(tr);
    } catch {
      ficaram += 1;
    }
  }
  if (ficaram) mostrarRecado(textos.caderno.fotosColadas.ficaram(ficaram));
}

const fotosDe = (dt: DataTransfer | null) => [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));

export const FotosColadas = Extension.create({
  name: "fotosColadas",
  addProseMirrorPlugins() {
    const { editor } = this;
    const depois = () => { const antes = deFora(editor); setTimeout(() => { if (!editor.isDestroyed) void guardarAsDeFora(editor, antes); }, 0); };
    return [
      new Plugin({
        key: new PluginKey("fotosColadas"),
        props: {
          handlePaste: (_v, ev) => {
            const fotos = fotosDe(ev.clipboardData);
            const html = ev.clipboardData?.getData("text/html") ?? "";
            // O Word manda junto uma "foto" do texto copiado: havendo texto, vale o texto.
            if (fotos.length && !ev.clipboardData?.getData("text/plain").trim() && (!html || soTemImagem(html))) {
              void porArquivos(editor, fotos);
              return true;
            }
            if (/<img/i.test(html)) depois();
            return false;
          },
          handleDrop: (view, ev, _parte, mudouDeLugar) => {
            const fotos = fotosDe(ev.dataTransfer);
            if (mudouDeLugar || !fotos.length) {
              if (!mudouDeLugar && /<img/i.test(ev.dataTransfer?.getData("text/html") ?? "")) depois();
              return false;
            }
            void porArquivos(editor, fotos, view.posAtCoords({ left: ev.clientX, top: ev.clientY })?.pos);
            return true;
          },
        },
      }),
    ];
  },
});
