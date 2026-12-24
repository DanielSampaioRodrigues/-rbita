import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import pacote from "./package.json" with { type: "json" };

// Versão de navegador (iPad): só quando VITE_ORBITA_WEB=1. Acrescenta o que faz
// o site virar um app na tela de início (manifesto, ícones, tela cheia) e o
// service worker que guarda os arquivos para abrir sem internet.
const WEB = process.env.VITE_ORBITA_WEB === "1";

/** A peça que abre as letras para o PDF (woff2-encoder) monta código em tempo de uso, e a política
 *  de conteúdo do Órbita não deixa (até a 0.60 o PDF não saía no Windows por isso). Aqui esse trecho
 *  vira uma função comum, que faz o mesmo. Se a peça mudar numa versão nova, a montagem para e avisa. */
export function semCodigoMontado(): Plugin {
  const COMECO = 'b="void"!==I[0].name,c="",W="",Y=0;';
  const FIM = "})(Function,m).apply(null,h)}(A,[C[0],null]";
  const COMUM = 'b="void"!==I[0].name;return function(){if(arguments.length!==G-2)P(`function ${A} called with ${arguments.length} arguments, expected ${G-2}`);' +
    "var d=l?[]:null,m=[B];for(var h=0;h<G-2;++h)m.push(I[h+2].toWireType(d,arguments[h]));var E=g.apply(null,m);" +
    "if(l)AQ(d);else for(var N=2;N<G;++N)null!==I[N].destructorFunction&&I[N].destructorFunction(m[N-1]);if(b)return I[0].fromWireType(E)}}(A,[C[0],null]";
  return {
    name: "orbita-sem-codigo-montado",
    apply: "build",
    transform(codigo, id) {
      if (!/woff2-encoder[\\/]dist[\\/]decompress\.js/.test(id)) return null;
      // O "for(var" do trecho original vira só "var": a função comum não tem laço ali.
      const i = codigo.indexOf(`for(var ${COMECO}`), f = codigo.indexOf(FIM, i);
      if (i < 0 || f < 0) throw new Error("woff2-encoder mudou: refazer o conserto do código montado (vite.config.ts).");
      return { code: `${codigo.slice(0, i)}var ${COMUM}${codigo.slice(f + FIM.length)}`, map: null };
    },
  };
}

/** A política de conteúdo do Windows (tauri.conf.json), com o que só o navegador precisa: falar
 *  direto com a IA que a pessoa escolher e o botão de entrar do Google. O resto é igual: nenhum
 *  código de fora roda dentro do Órbita, venha ele num livro, numa imagem ou num texto colado. */
export function politicaDoNavegador(): string {
  const conf = JSON.parse(readFileSync(new URL("./src-tauri/tauri.conf.json", import.meta.url), "utf8")) as { app: { security: { csp: string } } };
  const google = "https://accounts.google.com/gsi/";
  return conf.app.security.csp
    .replace(/connect-src [^;]+/, "connect-src 'self' data: blob: https: http://localhost:* http://127.0.0.1:*")
    // Imagens coladas de sites que não deixam copiar, e a foto da conta Google.
    .replace(/img-src ([^;]+)/, "img-src $1 https:")
    .replace(/script-src ([^;]+)/, `script-src $1 ${google}client`)
    .replace(/style-src ([^;]+)/, `style-src $1 ${google}style`)
    .replace(/frame-src ([^;]+)/, `frame-src $1 ${google}`);
}

function versaoDeNavegador(): Plugin {
  const pasta = new URL("./web-publico/", import.meta.url);
  const icones = ["icone-180.png", "icone-192.png", "icone-512.png", "icone-maskable-512.png"];
  return {
    name: "orbita-web",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${politicaDoNavegador()}" />`).replace(
          "</head>",
          [
            '    <link rel="manifest" href="./manifest.webmanifest" />',
            '    <link rel="apple-touch-icon" href="./icone-180.png" />',
            '    <meta name="apple-mobile-web-app-capable" content="yes" />',
            '    <meta name="mobile-web-app-capable" content="yes" />',
            '    <meta name="apple-mobile-web-app-title" content="Órbita" />',
            '    <meta name="apple-mobile-web-app-status-bar-style" content="default" />',
            '    <meta name="theme-color" content="#ffffff" />',
            "  </head>",
          ].join("\n"),
        );
    },
    generateBundle(_opcoes, bundle) {
      for (const nome of icones) this.emitFile({ type: "asset", fileName: nome, source: readFileSync(new URL(nome, pasta)) });
      this.emitFile({
        type: "asset",
        fileName: "manifest.webmanifest",
        source: JSON.stringify(
          {
            name: "Órbita",
            short_name: "Órbita",
            description: "Organização da vida, com calma, para pessoas neurodivergentes.",
            lang: "pt-BR",
            start_url: "./",
            scope: "./",
            display: "standalone",
            background_color: "#ffffff",
            theme_color: "#ffffff",
            icons: [
              { src: "./icone-192.png", sizes: "192x192", type: "image/png" },
              { src: "./icone-512.png", sizes: "512x512", type: "image/png" },
              { src: "./icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
            ],
          },
          null,
          2,
        ),
      });
      // O que mudou nesta versão: o primeiro bloco das notas (antes do primeiro "---").
      const notas = readFileSync(new URL("./notas-da-versao.md", import.meta.url), "utf8").split(/\n---\n/)[0].trim();
      this.emitFile({ type: "asset", fileName: "versao.json", source: JSON.stringify({ versao: pacote.version, notas }) });
      // As regras da ABNT e da APA: o app (também o do Windows) procura aqui se há novas.
      this.emitFile({ type: "asset", fileName: "normas.json", source: readFileSync(new URL("./src/caderno/normas/regras.json", import.meta.url), "utf8") });
      const arquivos = [...new Set([...Object.keys(bundle), "index.html", ...icones, "manifest.webmanifest"])].filter((f) => f !== "versao.json" && f !== "normas.json" && f !== "sw.js").sort();
      const sw = readFileSync(new URL("sw.js", pasta), "utf8").replace("__VERSAO__", pacote.version).replace("__ARQUIVOS__", JSON.stringify(arquivos));
      this.emitFile({ type: "asset", fileName: "sw.js", source: sw });
    },
  };
}

// Em desenvolvimento, a "pasta de mentira" da sincronização em /__pasta-teste/ (só com
// localStorage "orbita-sync-teste" ligado ou ?sync-teste no endereço; ver src/sincronia/).
function pastaDeTeste(): Plugin {
  return {
    name: "orbita-pasta-teste",
    apply: "serve",
    configureServer(servidor) {
      const { criarPasta } = createRequire(import.meta.url)("./scripts/pasta-teste.cjs") as { criarPasta: () => { atender: (q: unknown, s: unknown) => boolean } };
      const pasta = criarPasta();
      servidor.middlewares.use((q, s, seguir) => {
        if (!pasta.atender(q, s)) seguir();
      });
    },
  };
}

// Porta fixa para o Tauri encontrar a interface durante o desenvolvimento.
export default defineConfig({
  plugins: [react(), pastaDeTeste(), semCodigoMontado(), ...(WEB ? [versaoDeNavegador()] : [])],
  clearScreen: false,
  define: { __VERSAO__: JSON.stringify(pacote.version) },
  // Na web, caminhos relativos: o app funciona em qualquer subpasta do site.
  base: WEB ? "./" : "/",
  server: { port: 1420, strictPort: true },
  build: { target: "es2022", ...(WEB ? { outDir: "dist-web" } : {}) },
});
