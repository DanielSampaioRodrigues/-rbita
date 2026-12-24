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
// As ferramentas do caderno. Usam menos pontos por traço, porque aparecem menores.
const F = {
  voltar: ["M39 24H10", "M21 12 9 24 21 36"],
  caneta: ["M9 39 13 28 33 8 40 15 20 35Z", "M13 28 20 35", "M28 13 35 20"],
  lapis: ["M8 40 12 27 31 7 41 17 21 36Z", "M12 27 21 36", "M17 31 36 12", "M9 36 12 39"],
  pincel: ["M23 24 37 7 42 11 29 29Z", "M23 24 29 29C28 38 19 42 7 40 14 36 11 31 15 26 18 23 21 23 23 24"],
  borracha: ["M7 30 24 12 40 26 28 39H16Z", "M16 21 32 35"],
  selecionar: ["M31 27C38 25 42 21 42 16 42 10 33 7 23 7S6 11 6 18 12 28 19 28", "M22 18 42 33 32 35 28 44Z"],
  texto: ["M10 15V9H38V15", "M24 9V39", "M18 39H30"],
  mais: ["M24 9V39", "M9 24H39"],
  menos: ["M10 24H38"],
  desfazer: ["M10 19H29C36 19 40 24 40 29S36 39 29 39H18", "M19 9 9 19 19 29"],
  refazer: ["M38 19H19C12 19 8 24 8 29S12 39 19 39H30", "M29 9 39 19 29 29"],
  estojo: ["M7 18H41V36Q41 39 38 39H10Q7 39 7 36Z", "M7 26H41", "M14 18V9H19V18", "M26 18 28 8 33 9 31 18"],
  pontos: [bola(9, 24, 2.2), bola(24, 24, 2.2), bola(39, 24, 2.2)],
  cheia: ["M8 17V8H17", "M31 8H40V17", "M40 31V40H31", "M17 40H8V31"],
  fechar: ["M10 10 38 38", "M38 10 10 38"],
  formas: [bola(16, 31, 9), "M29 7 41 26H18Z"],
  regua: ["M6 31 31 6 42 17 17 42Z", "M14 24 18 28", "M20 18 26 24", "M26 12 30 16"],
  laser: ["M8 40 23 25", bola(28, 20, 5), "M28 6V10", "M42 20H38", "M38 10 35 13"],
  mao: ["M15 27V14Q15 11 17.5 11T20 14V24", "M20 22V9Q20 7 22.5 7T25 9V23", "M25 22V11Q25 9 27.5 9T30 11V24", "M30 23V15Q30 13 32.5 13T35 15V29C35 37 30 41 25 41S16 38 13 33L9 26Q9 22 12 23L15 27"],
  trava: ["M11 21H37V40H11Z", "M16 21V15C16 5 32 5 32 15V21"],
  conversa: ["M8 9H40V32H24L15 40V32H8Z", "M16 17H32", "M16 24H27"],
  enviar: ["M24 30V7", "M15 16 24 7 33 16", "M9 25V40H39V25"],
  papel: ["M11 7H30L38 15V41H11Z", "M30 7V15H38", "M17 23H31", "M17 31H31"],
  apresentar: ["M7 10H41V32H7Z", "M24 32V41", "M16 41H32"],
  marcador: ["M14 7H34V41L24 32 14 41Z"],
  lixeira: ["M9 13H39", "M14 13 16 41H32L34 13", "M19 13V8H29V13"],
  livros: ["M9 9H16V40H9Z", "M19.5 13H26V40H19.5Z", "M31 13 37 11 43 38 37 40Z"],
  imagem: ["M7 10H41V38H7Z", "M7 32 18 21 28 31 34 25 41 32", bola(31, 17, 2.5)],
  fita: ["M10 11H38", "M7.5 19 40 18 40.5 30 8 31Z", "M10 39H30"],
  adesivo: ["M24 8A16 16 0 1 0 40 24", "M24 8 40 24", "M24 8C22 18 30 26 40 24"],
  certo: ["M9 25 20 36 40 12"],
  tocar: ["M15 9 38 24 15 39Z"],
  pausar: ["M17 10V38", "M31 10V38"],
  parar: ["M13 13H35V35H13Z"],
  estrela: ["M24 8 28.5 19 40 19.8 31 27.4 34 39 24 32.6 14 39 17 27.4 8 19.8 19.5 19Z"],
  pergunta: ["M15 17C15 6 33 6 33 17 33 24 24 23 24 31", bola(24, 38, 1.6)],
  volta: ["M12 24A13.5 13.5 0 1 0 17 13.5", "M17.5 5.5 16 14 24.5 15.5"],
  falas: ["M8 13H30", "M8 21H40", "M8 29H34", "M8 37H25"],
  foto: ["M6 15H15L18 9H30L33 15H42V39H6Z", bola(24, 26, 7.5)],
  tabela: ["M7 11H41V37H7Z", "M7 20H41", "M20 11V37"],
  listas: ["M19 12H41", "M19 24H41", "M19 36H41", bola(9, 12, 2.2), bola(9, 24, 2.2), bola(9, 36, 2.2)],
  negrito: ["M14 8V40", "M14 8H25C35 8 35 23 25 23H14", "M14 23H27C38 23 38 40 27 40H14"],
  italico: ["M20 8H35", "M13 40H28", "M28 8 20 40"],
  sublinhado: ["M14 7V23C14 36 34 36 34 23V7", "M11 42H37"],
  tachado: ["M33 14C31 7 16 7 15 15 15 21 21 23 25 24", "M29 25C35 28 35 34 32 37 27 42 16 41 14 33", "M8 24H40"],
  estilo: ["M5 39 17 9 29 39", "M9.5 29H24.5", "M43 24V39", bola(37, 31.5, 6)],
  marcatexto: ["M15 28 32 8 41 16 24 36Z", "M15 28 11 36 24 36", "M7 43H41"],
  quadro: ["M6 8H21V19H6Z", "M27 29H42V40H27Z", "M13 19V35H27"],
  duplicar: ["M8 8H31V31H8Z", "M17 36V40H40V17H36"],
  lupa: [bola(21, 21, 12.5), "M30 30 41 41"],
  nota: ["M8 8H40V29L29 40H8Z", "M40 29H29V40"],
  citar: ["M20 13C11 16 9 23 10 33H20V22H13", "M39 13C30 16 28 23 29 33H39V22H32"],
  recolher: ["M10 17 24 31 38 17"],
  gota: ["M24 6C30 16 37 22 37 30A13 12 0 0 1 11 30C11 22 18 16 24 6Z", "M17 30C17 34 20 36 23 36"],
  recortar: ["M14 6V34H42", "M6 14H34V42"],
  tirarfundo: ["M24 8C29 8 32 12 32 17S29 26 24 26 16 22 16 17 19 8 24 8", "M10 41C11 32 17 29 24 29S37 32 38 41", "M6 9 9 12", "M42 9 39 12", "M5 22H9", "M43 22H39"],
  juntar: ["M9 9H27V27H9Z", "M21 21H39V39H21Z"],
  separar: ["M7 7H20V20H7Z", "M28 28H41V41H28Z", "M23 25 25 23", "M31 17 38 10", "M10 38 17 31"],
  lugar: ["M24 42C16 32 11 26 11 19A13 13 0 0 1 37 19C37 26 32 32 24 42Z", bola(24, 19, 4.5)],
  ouvir: ["M14 8 39 24 14 40Z"],
  pausar: ["M15 9H20V39H15Z", "M29 9H34V39H29Z"],
  parar: ["M11 11H37V37H11Z"],
  partes: ["M8 10H34", "M14 20H40", "M14 29H36", "M8 39H30"],
  arrumar: ["M7 9H20V20H7Z", "M28 9H41V20H28Z", "M7 28H20V39H7Z", "M28 33H41"],
  largura: ["M6 9H42V40", "M6 9V40", "M13 19H35", "M13 28H35"],
  inteira: ["M14 7H34V41H14Z", "M19 16H29", "M19 23H29"],
  duas: ["M5 11H24V38H5Z", "M24 11H43V38H24Z"],
  paginas: ["M7 8H20V26H7Z", "M28 8H41V26H28Z", "M7 34H20", "M28 34H41"],
  olho: ["M5 24C13 10 35 10 43 24 35 38 13 38 5 24", bola(24, 24, 5.5)],
  numerada: ["M19 12H41", "M19 24H41", "M19 36H41", "M7 9 10 7V16", "M6.5 31C8 28 13 29 12 32 11 35 7 37 6.5 40H13"],
  tarefas: ["M7 8H17V18H7Z", "M7 29H17V39H7Z", "M9 34 11.5 37 16 30", "M24 13H41", "M24 34H41"],
  aesquerda: ["M7 10H41", "M7 19H29", "M7 28H37", "M7 37H24"],
  aocentro: ["M7 10H41", "M13 19H35", "M9 28H39", "M16 37H32"],
  adireita: ["M7 10H41", "M19 19H41", "M11 28H41", "M24 37H41"],
  justificar: ["M7 10H41", "M7 19H41", "M7 28H41", "M7 37H41"],
  link: ["M21 27C17 23 17 19 20 16L27 9C31 5 40 13 36 18L31 23", "M27 21C31 25 31 29 28 32L21 39C17 43 8 35 12 30L17 25"],
  linha: ["M6 24H42", "M13 12H35", "M13 36H35"],
  quebra: ["M9 7V17H39V7", "M9 41V31H39V41", "M5 24H12", "M20 24H28", "M36 24H43"],
  dentro: ["M7 10H41", "M22 19H41", "M22 28H41", "M7 37H41", "M7 19 14 23.5 7 28"],
  fora: ["M7 10H41", "M22 19H41", "M22 28H41", "M7 37H41", "M14 19 7 23.5 14 28"],
  dedo: ["M19 27V11Q19 8 22 8T25 11V25", "M25 25V21Q25 19 27.5 19T30 21V26", "M30 26V23Q30 21 32.5 21T35 23V30C35 37 31 41 26 41 20 41 17 38 14 33L11 28Q11 24 14 25L19 30"],
};
for (const [nome, d] of Object.entries(F)) D[nome] = d;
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
Object.assign(MANCHAS, { texto: bola(24, 24, 16), pincel: "M23 24 29 29C28 38 19 42 7 40 14 36 11 31 15 26 18 23 21 23 23 24Z" });
const SEM_MANCHA = ["seta", "lua", "microfone", "caixa", "voltar", "mais", "menos", "desfazer", "refazer", "pontos", "cheia", "fechar", "listas", "negrito", "italico", "sublinhado", "recolher", "largura", "lixeira", "citar", "marcador", "paginas"];
// O visto (marcar compra, remédio) e o risco são desenhados à parte, mais grossos.
const GROSSOS = { visto: ["M11 25 20 33 38 9"] };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent('<svg><path id="r"/></svg>');
  const tracos = await p.evaluate(([D, GROSSOS, miudos]) => {
    const R = document.querySelector("#r");
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
    const n2 = (v) => { const t = (Math.round(v * 100) / 100).toString(); return t.replace(/^(-?)0\./, "$1."); };
    const junta = (a, b) => n2(a) + (n2(b).startsWith("-") ? "" : " ") + n2(b);
    const traco = (d, w, passo = 1.5) => {
      R.setAttribute("d", d);
      const L = R.getTotalLength(), n = Math.max(8, Math.round(L / passo)), a = rnd() * 6, c = rnd() * 6;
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
    for (const [nome, ds] of Object.entries(D)) { s = nome.length * 97 + nome.charCodeAt(0) * 31 + 7; saida[nome] = ds.map((d) => traco(d, 2.5, miudos.includes(nome) ? 2.4 : 1.5)).join(""); }
    for (const [nome, ds] of Object.entries(GROSSOS)) { s = 5; saida[nome] = ds.map((d) => traco(d, 4.6)).join(""); }
    return saida;
  }, [D, GROSSOS, Object.keys(F)]);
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
