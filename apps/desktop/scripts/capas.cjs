// Desenha a pincel os motivos das capas dos cadernos. O resultado vai para
// src/caderno/desenhosCapa.ts, já pronto (nada é calculado no app). Só precisa rodar quando um
// desenho mudar: node scripts/capas.cjs (usa o Playwright da máquina).
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

// Traços num quadro de 300 × 400 (a capa) e a grossura do pincel de cada motivo.
const D = {
  chuva: [7, Array.from({ length: 26 }, (_, i) => { const x = 40 + (i % 7) * 42 + (i % 2) * 14, y = 205 + ((i / 7) | 0) * 52 + ((i * 37) % 19); return `M${x} ${y}l-9 34`; })],
  circulo: [22, ["M196 206C120 196 66 252 76 312S172 392 226 350 262 236 208 214"]],
  serra: [13, ["M-10 330C40 250 76 296 110 262S170 210 206 268 270 300 320 250", "M-10 372C50 320 110 352 160 322S250 340 320 312"]],
  ondas: [11, [0, 1, 2, 3].map((i) => `M-10 ${240 + i * 42}C40 ${210 + i * 42} 70 ${270 + i * 42} 120 ${240 + i * 42}S200 ${210 + i * 42} 240 ${240 + i * 42} 290 ${262 + i * 42} 320 ${236 + i * 42}`)],
  folhas: [6, ["M160 400C158 330 166 270 182 206", ...[[164, 350, -1], [166, 318, 1], [170, 284, -1], [175, 250, 1]].flatMap(([x, y, s]) => [`M${x} ${y}C${x + s * 30} ${y - 44} ${x + s * 66} ${y - 44} ${x + s * 84} ${y - 34} ${x + s * 66} ${y - 6} ${x + s * 34} ${y + 4} ${x} ${y}`])]],
  faixas: [20, [230, 276, 322, 368].map((y, i) => `M${56 + i * 8} ${y}H${262 - i * 16}`)],
  lua: [9, ["M196 226A74 74 0 1 0 246 330 62 62 0 0 1 196 226"]],
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const tracos = await p.evaluate((D) => {
    const R = document.createElementNS("http://www.w3.org/2000/svg", "path");
    let s = 7;
    const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const f = (v) => +v.toFixed(1);
    // Um traço de pincel: entra fino, engrossa e sai fino, com leve tremor de mão.
    const traco = (d, w) => {
      R.setAttribute("d", d);
      const L = R.getTotalLength(), n = Math.max(8, Math.round(L / 9)), a = acaso() * 6, c = acaso() * 6, ida = [], volta = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, p0 = R.getPointAtLength(L * u), p1 = R.getPointAtLength(Math.min(L, L * u + 0.6)), p2 = R.getPointAtLength(Math.max(0, L * u - 0.6));
        const dx = p1.x - p2.x, dy = p1.y - p2.y, h = Math.hypot(dx, dy) || 1, nx = -dy / h, ny = dx / h;
        const g = (w / 2) * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, u * 1.5 + 0.12)) ** 0.6) * (1 + 0.12 * Math.sin(u * 9 + a)) * (u > 0.86 ? 1 - (u - 0.86) * 3.2 : 1);
        const t = Math.sin(u * 13 + c) * 0.9;
        ida.push([f(p0.x + nx * (g + t)), f(p0.y + ny * (g + t))]);
        volta.unshift([f(p0.x - nx * (g - t)), f(p0.y - ny * (g - t))]);
      }
      return "M" + [...ida, ...volta].map((q) => q.join(" ")).join("L") + "Z";
    };
    return Object.fromEntries(Object.entries(D).map(([k, [w, ds]]) => { s = k.length * 97 + 7; return [k, ds.map((d) => traco(d, w)).join("")]; }));
  }, D);
  await b.close();
  writeFileSync(join(__dirname, "../src/caderno/desenhosCapa.ts"), `// Gerado por scripts/capas.cjs: não editar à mão. Motivos a pincel das capas, num quadro de 300 × 400.
/* eslint-disable */
export const DESENHOS_CAPA = {
${Object.entries(tracos).map(([k, d]) => `  ${k}: ${JSON.stringify(d)},`).join("\n")}
} satisfies Record<string, string>;
export type DesenhoCapa = keyof typeof DESENHOS_CAPA;
export const NOMES_DESENHO_CAPA = Object.keys(DESENHOS_CAPA) as DesenhoCapa[];
`);
  console.log(Object.entries(tracos).map(([k, d]) => k + " " + d.length).join(", "));
})();
