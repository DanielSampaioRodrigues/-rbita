// Desenha os ícones do Órbita em traço de nanquim: entra fino, engrossa e sai fino, com leve
// tremor de mão. O resultado vai para src/icones/nanquim.ts, já pronto (nada é calculado no app).
// Só precisa rodar quando um desenho mudar: node scripts/nanquim.cjs (usa o Playwright da máquina).
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const bola = (x, y, r) => `M${x} ${y - r}a${r} ${r} 0 1 0 .01 0`;
// Os traços de cada desenho, num quadro de 48 × 48.
const D = {
  inicio: [bola(24, 24, 16), "M9 28Q15 21 20 26 25 31 30 25 34 21 39 25"],
  caderno: ["M13 8 35 7.5Q37 8 37 10L37.5 39Q37 41 35 41L13 41.5Z", "M19 8V41", "M25 17H32"],
  agenda: ["M8.5 13H40L39.5 40H9Z", "M9 21.5H39", "M17 8V16", "M31 8V16"],
  saude: ["M24 40C9 30 6 21 9 15 12 9 20 9 24 17 28 9 36 9 39 15 42 21 39 30 24 40"],
  pets: ["M24 24C29 24 34 30 33 36 32 40 28 38.5 24 38.5S16 40 15 36C14 30 19 24 24 24", "M11 18.5a3 4 0 1 0 .01 0", "M19 9.5a3 4.3 0 1 0 .01 0", "M29 9.5a3 4.3 0 1 0 .01 0", "M37 18.5a3 4 0 1 0 .01 0"],
  compras: ["M10 17H38L35.5 41H12.5Z", "M17 22C15 5 33 5 31 22"],
  hobbies: [bola(24, 24, 16), bola(24, 24, 4.5), "M14.5 23A9.5 9.5 0 0 1 21 15"],
  tudo: ["M9 9H20V20H9Z", "M28 9H39V20H28Z", "M9 28H20V39H9Z", "M28 28H39V39H28Z"],
  rotinas: ["M8 13 11 16 16 9", "M8 25 11 28 16 21", "M8 37 11 40 16 33", "M23 13H40", "M23 25H40", "M23 37H36"],
  foco: ["M13 8H35", "M13 40H35", "M16 8C16 17 24 19 24 24S16 31 16 40", "M32 8C32 17 24 19 24 24S32 31 32 40"],
  organizacao: ["M7 10H16V38H7Z", "M20 10H29V28H20Z", "M33 10H42V33H33Z"],
  ideias: ["M19 33C19 28 13 26 13 18.5A11 11 0 0 1 35 18.5C35 26 29 28 29 33Z", "M20 39H28"],
  projetos: ["M7 12H19L23 17H41V39H7Z", "M7 23H41"],
  estudos: ["M24 15C19 11 13 11 7 12V37C13 36 19 36 24 40 29 36 35 36 41 37V12C35 11 29 11 24 15V40"],
  leitura: ["M9 9H16V40H9Z", "M19.5 13H26V40H19.5Z", "M31 13 37 11 43 38 37 40Z"],
  dinheiro: ["M7 15H39Q41 15 41 17V38Q41 40 39 40H9Q7 40 7 38Z", "M7 15 31 8V15", "M41 24H33A3.5 3.5 0 0 0 33 31H41"],
  aparencia: [bola(24, 24, 16), "M24 8V40", "M28 15H36", "M28 22H39", "M28 29H38", "M28 35H33"],
  ajustes: ["M7 16H25", "M34 16H41", "M7 32H14", "M23 32H41", "M29.5 11.5a4.5 4.5 0 1 0 .01 0", "M18.5 27.5a4.5 4.5 0 1 0 .01 0"],
  seta: ["M9 24H38", "M27 13 39 24 27 35"],
  lua: ["M31 8A17 17 0 1 0 40 31 15 15 0 0 1 31 8"],
  microfone: ["M24 7C28 7 30 10 30 14V22C30 26 28 29 24 29S18 26 18 22V14C18 10 20 7 24 7", "M12 22C12 30 17 35 24 35S36 30 36 22", "M24 35V41", "M18 41H30"],
  caixa: ["M8 8H40V40H8Z"],
};
// A mancha de cor cobre só as partes fechadas do desenho. Estas têm um contorno próprio.
const MANCHAS = {
  saude: "M24 40C9 30 6 21 9 15 12 9 20 9 24 17 28 9 36 9 39 15 42 21 39 30 24 40Z",
  pets: "M24 24C29 24 34 30 33 36 32 40 28 38.5 24 38.5S16 40 15 36C14 30 19 24 24 24ZM11 18.5a3 4 0 1 0 .01 0M19 9.5a3 4.3 0 1 0 .01 0M29 9.5a3 4.3 0 1 0 .01 0M37 18.5a3 4 0 1 0 .01 0",
  foco: "M16 40C16 33 21 30 24 27 27 30 32 33 32 40Z",
  rotinas: "M6 7H18V42H6Z",
  estudos: "M24 15C35 11 35 11 41 12V37C35 36 29 36 24 40Z",
  aparencia: "M24 8A16 16 0 0 1 24 40Z",
  inicio: "M9 28Q15 21 20 26 25 31 30 25 34 21 39 25A16 16 0 0 1 9 28Z",
};
const SEM_MANCHA = ["seta", "lua", "microfone", "caixa"];
// O visto (marcar compra, remédio) e o risco são desenhados à parte, mais grossos.
const GROSSOS = { visto: ["M11 25 20 33 38 9"] };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent('<svg><path id="r"/></svg>');
  const tracos = await p.evaluate(([D, GROSSOS]) => {
    const R = document.querySelector("#r");
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
    const n2 = (v) => { const t = (Math.round(v * 100) / 100).toString(); return t.replace(/^(-?)0\./, "$1."); };
    const junta = (a, b) => n2(a) + (n2(b).startsWith("-") ? "" : " ") + n2(b);
    const traco = (d, w) => {
      R.setAttribute("d", d);
      const L = R.getTotalLength(), n = Math.max(8, Math.round(L / 1.5)), a = rnd() * 6, c = rnd() * 6;
      const pt = [], la = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, q = R.getPointAtLength(t * L);
        pt.push([q.x + Math.sin(t * 7 + a) * 0.32, q.y + Math.cos(t * 6 + c) * 0.32]);
        la.push(Math.max(0.9, w * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.06)) ** 0.55 + 0.16 * Math.sin(t * 9 + c))) / 2);
      }
      const e = [], dir = [];
      for (let i = 0; i <= n; i++) {
        const u = pt[Math.max(0, i - 1)], v = pt[Math.min(n, i + 1)], dx = v[0] - u[0], dy = v[1] - u[1], m = Math.hypot(dx, dy) || 1;
        e.push([pt[i][0] - (dy / m) * la[i], pt[i][1] + (dx / m) * la[i]]);
        dir.push([pt[i][0] + (dy / m) * la[i], pt[i][1] - (dx / m) * la[i]]);
      }
      const volta = [...e, ...dir.reverse()];
      let x = Math.round(volta[0][0] * 100) / 100, y = Math.round(volta[0][1] * 100) / 100, o = "M" + junta(x, y) + "l";
      volta.slice(1).forEach((q, i) => {
        const dx = Math.round((q[0] - x) * 100) / 100, dy = Math.round((q[1] - y) * 100) / 100;
        const par = junta(dx, dy);
        o += (i && !par.startsWith("-") ? " " : "") + par;
        x = Math.round((x + dx) * 100) / 100; y = Math.round((y + dy) * 100) / 100;
      });
      return o + "z";
    };
    const saida = {};
    for (const [nome, ds] of Object.entries(D)) { s = nome.length * 97 + nome.charCodeAt(0) * 31 + 7; saida[nome] = ds.map((d) => traco(d, 2.5)).join(""); }
    for (const [nome, ds] of Object.entries(GROSSOS)) { s = 5; saida[nome] = ds.map((d) => traco(d, 4.6)).join(""); }
    return saida;
  }, [D, GROSSOS]);
  await b.close();
  const linhas = Object.entries(tracos).map(([nome, t]) => {
    const mancha = SEM_MANCHA.includes(nome) || GROSSOS[nome] ? "" : (MANCHAS[nome] ?? D[nome].filter((d) => /Z$|a[\d.]+ [\d.]+ 0 1 0/.test(d)).join(""));
    return `  ${nome}: { traco: ${JSON.stringify(t)}${mancha ? `, mancha: ${JSON.stringify(mancha)}` : ""} },`;
  });
  writeFileSync(join(__dirname, "../src/icones/nanquim.ts"), `// Gerado por scripts/nanquim.cjs: não editar à mão. Ícones em traço de nanquim, num quadro de 48 × 48.
// "traco" é o contorno do traço (preenchido com a cor do texto); "mancha" é a cor por trás.
/* eslint-disable */
export const NANQUIM = {
${linhas.join("\n")}
} satisfies Record<string, { traco: string; mancha?: string }>;
export type DesenhoNanquim = keyof typeof NANQUIM;
`);
  console.log(linhas.join("\n").length, "caracteres,", linhas.length, "desenhos");
})();
