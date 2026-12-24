// Gera os ícones do pacote da loja da Microsoft (src-tauri/loja/imagens) a partir do
// desenho do ícone. Rodar de novo só quando o ícone mudar:  node scripts/imagens-loja.cjs
const fs = require("fs");
const path = require("path");
let playwright;
try { playwright = require("playwright"); } catch { playwright = require("/opt/node-tools/node_modules/playwright"); }

const PASTA = path.resolve(__dirname, "../src-tauri/loja/imagens");
const NOITE = "#1c2948", ANEL = "#a3b2cd", CENTRO = "#f7f8fb", SOL = "#dd9a2c";

/** O desenho do icone.svg. Bem pequeno, o traço engrossa e a folga some, para continuar legível. */
function marca({ fundo, miudo = false }) {
  const m = miudo ? { r: 318, traco: 78, centro: 150, x: 787, y: 353, sol: 112, borda: 40 } : { r: 290, traco: 40, centro: 126, x: 763, y: 367, sol: 74, borda: 26 };
  const folga = miudo ? 8 : 64;
  return `${fundo ? `<rect x="${folga}" y="${folga}" width="${1024 - 2 * folga}" height="${1024 - 2 * folga}" rx="${miudo ? 224 : 200}" fill="${NOITE}"/>` : ""}
    <circle cx="512" cy="512" r="${m.r}" fill="none" stroke="${ANEL}" stroke-width="${m.traco}"/>
    <circle cx="512" cy="512" r="${m.centro}" fill="${CENTRO}"/>
    <circle cx="${m.x}" cy="${m.y}" r="${m.sol}" fill="${SOL}" stroke="${NOITE}" stroke-width="${m.borda}"/>`;
}
const quadrado = (op) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">${marca(op)}</svg>`;
/** Bloco do menu Iniciar: o fundo azul vem do manifesto; aqui só a marca, no centro. */
const bloco = (l, a, parte) => {
  const lado = Math.min(l, a) * parte;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${a}" width="100%" height="100%"><svg x="${(l - lado) / 2}" y="${(a - lado) / 2}" width="${lado}" height="${lado}" viewBox="168 168 688 688">${marca({ fundo: false })}</svg></svg>`;
};

const lista = [];
const ESCALAS = [100, 125, 150, 200, 400];
for (const e of ESCALAS) {
  const x = (n) => Math.round((n * e) / 100);
  lista.push([`StoreLogo.scale-${e}`, x(50), x(50), quadrado({ fundo: true })]);
  lista.push([`Square44x44Logo.scale-${e}`, x(44), x(44), quadrado({ fundo: true, miudo: x(44) <= 32 })]);
  lista.push([`Square71x71Logo.scale-${e}`, x(71), x(71), bloco(71, 71, 0.6)]);
  lista.push([`Square150x150Logo.scale-${e}`, x(150), x(150), bloco(150, 150, 0.48)]);
  lista.push([`Wide310x150Logo.scale-${e}`, x(310), x(150), bloco(310, 150, 0.48)]);
  lista.push([`Square310x310Logo.scale-${e}`, x(310), x(310), bloco(310, 310, 0.4)]);
}
// Barra de tarefas, busca e lista de programas: o ícone inteiro, sem placa atrás.
for (const n of [16, 20, 24, 30, 32, 40, 48, 64, 96, 256]) {
  for (const forma of ["", "_altform-unplated", "_altform-lightunplated"]) lista.push([`Square44x44Logo.targetsize-${n}${forma}`, n, n, quadrado({ fundo: true, miudo: n <= 32 })]);
}

(async () => {
  fs.rmSync(PASTA, { recursive: true, force: true });
  fs.mkdirSync(PASTA, { recursive: true });
  const b = await playwright.chromium.launch();
  const p = await b.newPage();
  for (const [nome, l, a, svg] of lista) {
    await p.setViewportSize({ width: l, height: a });
    await p.setContent(`<style>html,body{margin:0;background:transparent;overflow:hidden}svg{display:block}</style><div style="width:${l}px;height:${a}px">${svg}</div>`);
    await p.screenshot({ path: path.join(PASTA, `${nome}.png`), omitBackground: true });
  }
  await b.close();
  console.log(`${lista.length} imagens em ${PASTA}`);
})();
