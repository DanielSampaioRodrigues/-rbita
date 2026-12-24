// Teste de ponta a ponta da versão de navegador (iPad), na interface de verdade, com Playwright.
//
// COMO USAR (o script NÃO monta o app; só serve o que já foi montado):
//   cd apps/desktop
//   pnpm motor && rm -rf dist-web && VITE_ORBITA_WEB=1 pnpm exec vite build
//   node scripts/teste-web.cjs            (opções: --porta 8780, --mostrar para abrir a janela)
//
// São seis roteiros independentes, que rodam ao mesmo tempo (uns 40 segundos):
//   dia a dia    primeira vez sem PIN, um dado em cada espaço, recarregar, fechar logo depois de escrever, duas abas
//   lista        "Para fazer" no Hoje: escrever, colar, riscar, mudar a ordem, guardar, trazer de novo e virar o dia
//   telas        abre todas as telas, abas e ajustes, de dia, de noite e no celular, e junta os erros
//   proteção     PIN, bloquear, PIN errado, as 6 palavras, senha, cópia, restaurar num navegador limpo e por cima
//   de fora      livro com código escondido, foto, figurinha, texto colado e PDF: funcionam, e nada de fora roda nem é chamado
//   atualização  só com --antes <pasta>: cria dados na versão anterior já montada e abre com a nova, no mesmo endereço
//                (a versão no ar está no repositório orbita-versoes, pasta app)
//   Para rodar só alguns: --so "dia a dia,telas"
//
// Teste cruzado com o Windows (opção --cruzado <pasta>):
//   1. no src-tauri: ORBITA_CRUZADO=<pasta> cargo test --release gerar_backup_do_windows -- --ignored
//      (grava do-windows.orbita-backup e do-windows.json na pasta);
//   2. node scripts/teste-web.cjs --so proteção --cruzado <pasta>: abre o backup do Windows aqui (senha e 6 palavras)
//      e grava o backup feito no navegador em do-navegador.orbita-backup e do-navegador.json;
//   3. no src-tauri: ORBITA_CRUZADO=<pasta> cargo test --release abrir_backup_do_navegador -- --ignored
//
// Precisa do Playwright com o Chromium instalados. Termina com código 1 se algo falhou.

const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");

let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = require("/opt/node-tools/node_modules/playwright");
}

const arg = (nome, padrao) => {
  const i = process.argv.indexOf(nome);
  return i >= 0 ? process.argv[i + 1] : padrao;
};
const PORTA = Number(arg("--porta", "8780"));
const MOSTRAR = process.argv.includes("--mostrar");
const CRUZADO = arg("--cruzado", null);
const ANTES = arg("--antes", null);
const SO = arg("--so", "").split(",").map((s) => s.trim()).filter(Boolean);
const DIST = path.resolve(__dirname, "../dist-web");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "orbita-teste-web-"));
const PIN = "2580";
const SENHA = "gato azul na lua";

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error(`Não achei ${DIST}/index.html. Monte antes: pnpm motor && VITE_ORBITA_WEB=1 pnpm exec vite build`);
  process.exit(2);
}

// ── Servidor ─────────────────────────────────────────────────────────────────
const TIPOS = { ".wasm": "application/wasm", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const servir = (porta, pasta) =>
  new Promise((ok) => {
    const s = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split("?")[0]);
      if (u.endsWith("/")) u += "index.html";
      const f = path.join(pasta(), u);
      if (!f.startsWith(pasta())) return r.writeHead(403), r.end();
      fs.readFile(f, (e, d) => {
        if (e) return r.writeHead(404), r.end();
        r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" });
        r.end(d);
      });
    });
    s.listen(porta, () => ok(s));
  });

// ── Ajudantes ────────────────────────────────────────────────────────────────
const problemas = [];
class Roteiro {
  constructor(nome, b, endereco) {
    this.nome = nome;
    this.b = b;
    this.endereco = endereco;
    this.etapa = "início";
  }
  passo(n) {
    this.etapa = n;
    console.log(`· ${this.nome}: ${n}`);
  }
  falhou(msg) {
    problemas.push(`${this.nome} › ${this.etapa}: ${msg}`);
    console.log(`  ✗ ${this.nome} › ${this.etapa}: ${msg}`);
  }
  confere(certo, msg) {
    if (!certo) this.falhou(msg);
  }
  async contexto(opcoes = {}) {
    // Sem service worker: aqui interessa o app que foi montado agora, e não o guardado de outra vez.
    return this.b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, serviceWorkers: "block", locale: "pt-BR", timezoneId: "America/Sao_Paulo", ...opcoes });
  }
  async pagina(ctx, ir = true) {
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.on("console", (m) => m.type() === "error" && !/service worker/i.test(m.text()) && this.falhou(`console: ${m.text().slice(0, 300)}`));
    p.on("pageerror", (e) => this.falhou(`erro na página: ${String(e).slice(0, 300)}`));
    if (ir) await p.goto(this.endereco);
    this.p = p;
    return p;
  }
}
const nome = (texto) => new RegExp(`^${texto}`);
const hoje = (p) => p.getByRole("button", { name: "Hoje", exact: true }).first();
const conteudo = (p) => p.locator(".conteudo");
const janela = (p) => p.getByRole("dialog").last();
/** Espera um texto aparecer na tela aberta. */
const ve = (p, texto, ms = 4000) => conteudo(p).getByText(texto).first().waitFor({ state: "visible", timeout: ms }).then(() => true, () => false);

async function primeiraVez(p) {
  await p.getByRole("button", { name: nome("Começar") }).click();
  await p.getByRole("button", { name: nome("Escolher tudo") }).click();
  await p.getByRole("button", { name: nome("Abrir o Órbita") }).click();
  await hoje(p).waitFor();
}
async function ir(p, tela) {
  await p.getByRole("button", { name: "Tudo", exact: true }).first().click();
  await conteudo(p).getByRole("button", { name: nome(tela) }).first().click();
  await p.waitForTimeout(250);
}
async function ajuste(p, assunto) {
  await ir(p, "Ajustes");
  await conteudo(p).getByRole("button", { name: nome(assunto) }).first().click();
  await p.waitForTimeout(250);
}
async function anotar(p, texto) {
  await p.locator(".anotar-campo").fill(texto);
  await p.keyboard.press("Enter");
}
async function temIdeia(p, texto) {
  await ir(p, "Ideias");
  return ve(p, texto);
}
const bloquear = (p) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "l", code: "KeyL", ctrlKey: true, bubbles: true })));
async function entrarComPin(p, pin = PIN) {
  await p.getByLabel("PIN").fill(pin);
  await p.getByRole("button", { name: "Entrar" }).click();
}
async function digitarPalavras(p, palavras) {
  for (let i = 0; i < palavras.length; i++) await p.getByLabel(`Palavra ${i + 1}`).fill(palavras[i]);
}
/** O que o aparelho tem guardado (só os nomes, e se há texto legível no meio). */
const guardado = (p, texto) =>
  p.evaluate(async (t) => {
    const d = await new Promise((ok, erro) => { const q = indexedDB.open("orbita"); q.onsuccess = () => ok(q.result); q.onerror = () => erro(q.error); });
    const loja = d.transaction("guardado").objectStore("guardado");
    const ler = (q) => new Promise((ok) => { q.onsuccess = () => ok(q.result); });
    const chaves = await ler(loja.getAllKeys()), valores = await ler(d.transaction("guardado").objectStore("guardado").getAll());
    d.close();
    const latin = (v) => (v instanceof Uint8Array ? new TextDecoder("latin1").decode(v) : JSON.stringify(v, (_, x) => (x instanceof Uint8Array ? new TextDecoder("latin1").decode(x) : x)) ?? "");
    return { chaves: chaves.map(String), legivel: !!t && valores.some((v) => latin(v).includes(t)) };
  }, texto);

// ── Um dado em cada espaço: [tela, o que fazer, o que tem que aparecer depois] ──
const DADOS = [
  ["Projetos", async (p) => { await conteudo(p).getByRole("button", { name: "Novo projeto" }).first().click(); await janela(p).getByRole("textbox").first().fill("Projeto do teste"); await janela(p).getByRole("button", { name: /^(Criar|Salvar)/ }).click(); }, "Projeto do teste"],
  ["Agenda", async (p) => { await conteudo(p).getByRole("button", { name: "Novo compromisso" }).click(); await janela(p).getByRole("textbox").first().fill("Consulta do teste"); await janela(p).getByRole("button", { name: /^(Criar|Salvar)/ }).click(); }, "Consulta do teste"],
  ["Rotinas", async (p) => { await conteudo(p).getByRole("button", { name: "Nova rotina" }).click(); await janela(p).getByRole("textbox").first().fill("Rotina do teste"); await janela(p).getByRole("button", { name: /^(Criar|Salvar)/ }).click(); }, "Rotina do teste"],
  ["Dinheiro", async (p) => { await conteudo(p).getByRole("button", { name: "Registrar um gasto" }).click(); await janela(p).getByRole("textbox").first().fill("12,50"); await janela(p).getByLabel(/^(Com o quê|O que foi|Descrição|Nome)/).first().fill("Caneta do teste").catch(() => {}); await janela(p).getByRole("button", { name: /^(Guardar|Registrar|Salvar)/ }).click(); }, /12,50/],
  ["Compras", async (p) => { await p.getByLabel("O que falta comprar?").fill("Arroz do teste"); await p.keyboard.press("Enter"); }, "Arroz do teste"],
  ["Pets", async (p) => { await conteudo(p).getByRole("button", { name: "Adicionar um pet" }).click(); await janela(p).getByRole("textbox").first().fill("Gata do teste"); await janela(p).getByRole("button", { name: /^(Criar|Salvar|Adicionar)/ }).click(); }, "Gata do teste"],
  ["Lazer", async (p) => { await conteudo(p).getByRole("button", { name: "Adicionar", exact: true }).click(); await janela(p).getByRole("textbox").first().fill("Filme do teste"); await janela(p).getByRole("button", { name: /^(Criar|Salvar|Adicionar)/ }).click(); }, "Filme do teste"],
  ["Leitura", async (p) => { await conteudo(p).getByRole("button", { name: "Adicionar livro" }).first().click(); await janela(p).getByLabel("Título").fill("Livro do teste"); const [fc] = await Promise.all([p.waitForEvent("filechooser"), janela(p).getByRole("button", { name: "Escolher arquivo" }).click()]); await fc.setFiles(path.join(__dirname, "fixtures", "livro-teste.epub")); await p.waitForTimeout(900); await janela(p).getByRole("button", { name: nome("Salvar") }).click(); }, "Livro do teste"],
];

async function criarCaderno(p, titulo) {
  await ir(p, "Caderno");
  await conteudo(p).getByRole("button", { name: "Novo", exact: true }).first().click();
  await p.getByRole("menuitem", { name: nome("Caderno") }).click();
  await janela(p).getByRole("textbox").first().fill(titulo);
  await janela(p).getByRole("button", { name: nome("Criar e abrir") }).click();
  const folha = p.locator(".caderno-folha-area").last();
  await folha.waitFor();
  await p.waitForTimeout(400);
  const r = await p.locator(".caderno-rolagem").boundingBox();
  await p.mouse.move(r.x + 250, r.y + 200);
  await p.mouse.down();
  for (let i = 1; i <= 14; i++) await p.mouse.move(r.x + 250 + i * 12, r.y + 200 + (i % 2) * 18);
  await p.mouse.up();
  await p.waitForTimeout(200);
}
const tracos = (p) => p.locator(".caderno-desenho path").count();
const sairDoCaderno = async (p) => { await p.locator(".cad-voltar").click(); await p.waitForTimeout(300); };

// ── Roteiro 1: dia a dia ─────────────────────────────────────────────────────
async function diaADia(r) {
  const ctx = await r.contexto();
  let p = await r.pagina(ctx);
  r.passo("primeira vez, sem PIN");
  await primeiraVez(p);
  r.passo("anotar no campo do alto");
  await anotar(p, "Ideia do teste");
  r.confere(await temIdeia(p, "Ideia do teste"), "a ideia não apareceu em Ideias");
  for (const [tela, fazer, achar] of DADOS) {
    r.passo(`criar em ${tela}`);
    await ir(p, tela);
    try { await fazer(p); } catch (e) { r.falhou(String(e.message).split("\n")[0]); await p.screenshot({ path: path.join(TMP, `${tela}.png`) }); await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); continue; }
    r.confere(await ve(p, achar), "não apareceu depois de criar");
  }
  r.passo("caderno: um traço");
  await criarCaderno(p, "Caderno do teste");
  const antes = await tracos(p);
  r.confere(antes > 0, "o traço não apareceu");
  await sairDoCaderno(p);

  const conferir = async (onde) => {
    r.passo(`conferir tudo ${onde}`);
    r.confere(await temIdeia(p, "Ideia do teste"), "sumiu a ideia");
    for (const [tela, , achar] of DADOS) { await ir(p, tela); r.confere(await ve(p, achar), `sumiu o dado de ${tela}`); }
    await ir(p, "Caderno");
    await conteudo(p).getByRole("button", { name: /Caderno do teste/ }).first().click();
    await p.waitForTimeout(900);
    r.confere((await tracos(p)) >= antes, "sumiu o traço do caderno");
    await sairDoCaderno(p);
  };
  await p.reload();
  await hoje(p).waitFor();
  await conferir("depois de recarregar");

  r.passo("escrever e fechar logo em seguida");
  await anotar(p, "Ideia antes de fechar");
  await p.waitForTimeout(150);
  await p.close({ runBeforeUnload: true });
  p = await r.pagina(ctx);
  await hoje(p).waitFor();
  r.confere(await temIdeia(p, "Ideia antes de fechar"), "o que foi escrito logo antes de fechar se perdeu");

  r.passo("duas abas: só uma por vez");
  await anotar(p, "Escrito na primeira aba");
  const p2 = await r.pagina(ctx);
  await p2.getByRole("button", { name: "Usar nesta aba" }).click();
  await hoje(p2).waitFor();
  r.confere(await temIdeia(p2, "Escrito na primeira aba"), "a segunda aba não tem o que a primeira escreveu");
  await p.getByText(/outra aba/).first().waitFor();
  const g = await guardado(p2, "Escrito na primeira aba");
  r.confere(!g.legivel, "há texto aberto no que fica guardado no aparelho");
  r.confere(g.chaves.some((k) => k.startsWith("banco/")), "o banco não está guardado em pedaços");
  await ctx.close();
}

// ── A lista "Para fazer" do Hoje ─────────────────────────────────────────────
async function listaDoHoje(r) {
  const ctx = await r.contexto();
  const dia = (d, h) => new Date(2027, 0, d, h);
  await ctx.clock.setSystemTime(dia(12, 22));
  const p = await r.pagina(ctx);
  await primeiraVez(p);
  const campo = p.getByLabel("Uma coisa para fazer hoje");
  const abertas = async () => (await p.locator(".fazer-abertas .risco").allTextContents()).join(" | ");
  const feitas = async () => (await p.locator(".fazer.feito .risco").allTextContents()).join(" | ");
  const igual = async (ler, certo, frase) => {
    for (let i = 0; i < 20 && (await ler()) !== certo; i++) await p.waitForTimeout(100);
    r.confere((await ler()) === certo, `${frase}: ${await ler()}`);
  };
  r.passo("escrever, colar e não repetir");
  await campo.fill("Lavar a louça");
  await campo.press("Enter");
  await igual(abertas, "Lavar a louça", "não entrou");
  await campo.fill("- Regar as plantas\n- Varrer\n[ ] Pagar a luz");
  await campo.press("Enter");
  await igual(abertas, "Lavar a louça | Regar as plantas | Varrer | Pagar a luz", "colar várias linhas");
  await campo.fill("lavar a louca");
  await campo.press("Enter");
  await p.getByText("Lavar a louça já está na lista.").first().waitFor();
  r.passo("mudar a ordem pelo teclado e pela janela");
  await p.getByRole("button", { name: "Varrer: marcar que já fiz" }).focus();
  await p.keyboard.press("Alt+ArrowUp");
  await igual(abertas, "Lavar a louça | Varrer | Regar as plantas | Pagar a luz", "Alt e seta");
  await p.getByRole("button", { name: "Mudar Pagar a luz" }).click();
  await janela(p).getByRole("button", { name: "Subir" }).click();
  await janela(p).getByText("Lugar na lista: 3 de 4").waitFor();
  await janela(p).getByRole("button", { name: "Deixar para depois" }).click();
  await igual(abertas, "Lavar a louça | Varrer | Regar as plantas", "deixar para depois");
  r.passo("riscar e desfazer");
  await p.getByRole("button", { name: "Varrer: marcar que já fiz" }).click();
  await p.getByRole("button", { name: "Lavar a louça: marcar que já fiz" }).click();
  await igual(feitas, "Varrer | Lavar a louça", "riscar");
  await p.getByRole("button", { name: "Lavar a louça: devolver para a lista" }).click();
  await igual(abertas, "Lavar a louça | Regar as plantas", "desfazer o risco");
  r.passo("guardar no Hoje pelo campo do alto");
  await anotar(p, "ligar para a vó hoje");
  await igual(abertas, "Lavar a louça | Regar as plantas | Ligar para a vó", "campo do alto");
  r.passo("virar o dia");
  await p.waitForTimeout(1200);
  await ctx.clock.setSystemTime(dia(13, 9));
  await p.reload();
  await hoje(p).waitFor();
  await igual(abertas, "Lavar a louça | Regar as plantas | Ligar para a vó", "o que não deu tinha que continuar");
  await igual(feitas, "", "o que foi feito ontem tinha que sair");
  r.passo("trazer de novo");
  await p.getByRole("button", { name: "Trazer de novo" }).click();
  await janela(p).getByRole("button", { name: /^Varrer/ }).click();
  await janela(p).getByRole("button", { name: /^Varrer.*na lista/ }).waitFor();
  await janela(p).getByRole("button", { name: "Pronto" }).click();
  await campo.fill("pag");
  await p.getByRole("button", { name: /^Pagar a luz/ }).click();
  await igual(abertas, "Lavar a louça | Regar as plantas | Ligar para a vó | Varrer | Pagar a luz", "trazer de novo");
  r.passo("uma coisa só na baixa energia");
  await p.keyboard.press("Control+Shift+E");
  await p.getByText("Da sua lista do Hoje").waitFor();
  r.confere(await p.locator(".baixa-energia").getByText("Lavar a louça").isVisible(), "a lista não chegou ao modo baixa energia");
  await ctx.close();
}

// ── Roteiro 2: todas as telas ────────────────────────────────────────────────
async function telas(r) {
  const ctx = await r.contexto();
  const p = await r.pagina(ctx);
  r.passo("primeira vez");
  await primeiraVez(p);
  const LISTA = ["Organização", "Ideias", "Projetos", "Agenda", "Rotinas", "Foco", "Dinheiro", "Saúde", "Compras", "Estudos", "Pets", "Leitura", "Lazer", "Caderno", "Aparência", "Ajustes"];
  const visitar = async () => {
    for (const tela of LISTA) {
      r.etapa = tela;
      await ir(p, tela);
      const abas = conteudo(p).getByRole("tab");
      for (let i = 1; i < (await abas.count()); i++) await abas.nth(i).click();
      const largura = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      r.confere(largura <= 1, `a tela rola ${largura}px para o lado`);
      r.confere((await p.getByText("Esta parte do Órbita parou").count()) === 0, "a tela quebrou");
    }
  };
  r.passo("todas as telas, no computador");
  await visitar();
  r.passo("cada assunto dos Ajustes");
  await ir(p, "Ajustes");
  const assuntos = await conteudo(p).getByRole("button").evaluateAll((l) => l.map((b) => (b.innerText || "").split("\n")[0].trim()));
  for (const a of assuntos.slice(0, 10)) { r.etapa = `Ajustes > ${a}`; await conteudo(p).getByRole("button", { name: nome(a) }).first().click(); await p.waitForTimeout(150); }
  r.passo("de noite, no celular");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.setViewportSize({ width: 390, height: 844 });
  await visitar();
  await ctx.close();
}

// ── Roteiro 5: o que vem de fora ──────────────────────────────────────────────
// Roda com a política de conteúdo ligada (a mesma do Windows): o que ela proibir por engano aparece aqui.
async function deFora(r) {
  const ctx = await r.contexto();
  const p = await r.pagina(ctx, false);
  const fora = [];
  p.on("request", (q) => { if (/^https?:/.test(q.url()) && !q.url().startsWith(r.endereco)) fora.push(q.url()); });
  // O que a política barrou de propósito (o livro hostil) aparece no console; aqui isso é acerto.
  const falhar = r.falhou.bind(r);
  r.falhou = (m) => (/rastreio\.invalid|Blocked script execution|mau\.js|unload is not allowed|inline (script|event handler)/.test(m) ? undefined : falhar(m));
  await p.goto(r.endereco);
  const invadiu = () => p.evaluate(() => window.INVADIU ?? null);
  r.passo("primeira vez");
  await primeiraVez(p);
  r.confere(!!(await p.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.includes("object-src 'none'"))), "a página não traz a política de conteúdo");

  r.passo("livro com código escondido");
  await ir(p, "Leitura");
  await conteudo(p).getByRole("button", { name: "Adicionar livro" }).first().click();
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), janela(p).getByRole("button", { name: "Escolher arquivo" }).click()]);
  await fc.setFiles(path.join(__dirname, "fixtures", "livro-hostil.epub"));
  await p.waitForTimeout(900);
  await janela(p).getByRole("button", { name: nome("Salvar") }).click();
  await p.waitForTimeout(500);
  await conteudo(p).getByRole("button", { name: /^(Ler|Abrir|Continuar)|Livro hostil/ }).first().click();
  const pagina = async () => { for (const q of p.frames()) if (q !== p.mainFrame() && (await q.locator("h1.verde").count().catch(() => 0))) return q; return null; };
  let livro = null;
  for (let i = 0; i < 40 && !(livro = await pagina()); i++) await p.waitForTimeout(200);
  r.confere(!!livro, "o livro não abriu");
  if (livro) {
    await p.waitForTimeout(500);
    const v = await livro.evaluate(() => ({ cor: [...document.styleSheets].some((f) => { try { return [...f.cssRules].some((c) => c.selectorText === ".verde"); } catch { return false; } }), foto: document.querySelector("#dentro")?.naturalWidth ?? 0 }));
    r.confere(v.cor, "o estilo do livro não carregou");
    r.confere(v.foto === 20, "a imagem de dentro do livro não carregou");
    r.confere((await invadiu()) === null, `o código do livro rodou (${await invadiu()})`);
  }
  await p.goto(r.endereco);
  await hoje(p).waitFor();

  r.passo("foto e figurinha no caderno");
  await criarCaderno(p, "Caderno com fotos");
  const foto = path.join(__dirname, "fixtures", "foto-teste.png");
  const paginas = async () => p.evaluate(() => document.querySelectorAll(".caderno-folha-area").length);
  const antes = await paginas();
  await p.locator('input[type=file][accept^=".pdf"]').first().setInputFiles([foto]);
  for (let i = 0; i < 30 && (await paginas()) <= antes; i++) await p.waitForTimeout(200);
  r.confere((await paginas()) > antes, "a foto importada não virou página");
  await p.locator('input[type=file][accept="image/*"]').first().setInputFiles([foto]);
  await p.getByRole("button", { name: nome("Só a foto") }).click();
  await p.waitForTimeout(1200);
  const fotos = await p.evaluate(() => [...document.querySelectorAll(".caderno-folha-area image, .caderno-folha-area img")].length);
  r.confere(fotos >= 2, `só ${fotos} foto(s) à vista no caderno`);

  r.passo("texto colado com código");
  await p.evaluate(() => {
    const d = new DataTransfer();
    d.setData("text/html", '<p>Colado <b>forte</b></p><img src="x" onerror="window.INVADIU=\'colado\'"><script>window.INVADIU="colado"</' + 'script><svg onload="window.INVADIU=\'svg\'"></svg><a href="javascript:window.INVADIU=1">x</a>');
    d.setData("text/plain", "Colado forte");
    (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
  });
  await p.waitForTimeout(700);
  r.confere((await invadiu()) === null, `o código colado rodou (${await invadiu()})`);
  r.confere((await p.locator('a[href^="javascript"]').count()) === 0, "ficou um link com código");

  r.passo("PDF do caderno leva as fotos");
  await p.keyboard.press("Escape");
  await p.locator('.cad-alto button[aria-haspopup="dialog"]').last().click();
  await p.waitForTimeout(300);
  const [baixado] = await Promise.all([
    p.waitForEvent("download", { timeout: 25000 }),
    (async () => { await p.getByRole("menuitem", { name: "PDF do caderno inteiro" }).or(p.getByRole("button", { name: "PDF do caderno inteiro" })).first().click(); const b = janela(p).getByRole("button", { name: /^(Salvar|Baixar)/ }); await b.waitFor({ timeout: 15000 }).then(() => b.click(), () => undefined); })(),
  ]);
  const pdf = fs.readFileSync(await baixado.path()).toString("latin1");
  r.confere(/\/Subtype\s*\/Image/.test(pdf), "o PDF saiu sem as fotos");
  // As fichas do PDF vão comprimidas: abre cada parte para achar a letra embutida.
  const partes = [...pdf.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((m) => { try { return zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1"); } catch { return ""; } });
  r.confere([pdf, ...partes].some((x) => x.includes("/FontFile2")), "o PDF saiu sem as letras do Órbita");
  if (process.env.GUARDAR_PDF) await baixado.saveAs(process.env.GUARDAR_PDF);

  r.passo("documento em PDF e Word");
  await p.goto(r.endereco);
  await hoje(p).waitFor();
  await ir(p, "Caderno");
  await conteudo(p).getByRole("button", { name: "Novo", exact: true }).first().click();
  await p.getByRole("menuitem", { name: nome("Documento de texto") }).click();
  await janela(p).getByRole("textbox").first().fill("Trabalho do teste");
  await janela(p).getByRole("button", { name: nome("Criar e abrir") }).click();
  await p.locator(".doc-conteudo").waitFor();
  await p.locator(".doc-conteudo").click();
  await p.keyboard.type("A memória não é um depósito.");
  await p.waitForTimeout(300);
  // Foto colada (com fundo transparente), dois arquivos de uma vez, e texto de um site com imagem.
  const naTela = () => p.evaluate(() => [...document.querySelectorAll(".doc-conteudo img")].map((i) => ({ src: i.src.slice(0, 22), larg: i.naturalWidth })));
  const colar = (modo) => p.evaluate(async (m) => {
    const d = new DataTransfer();
    const t = document.createElement("canvas"); t.width = 60; t.height = 40; const g = t.getContext("2d"); g.fillStyle = "#236"; g.fillRect(10, 10, 20, 20);
    const b = await new Promise((ok) => t.toBlob(ok, "image/png"));
    if (m === "fotos") { d.items.add(new File([b], "image.png", { type: "image/png" })); d.items.add(new File([b], "esquema.png", { type: "image/png" })); }
    else d.setData("text/html", `<p>Do site <a href="javascript:window.INVADIU=1">aqui</a></p><p data-pm-slice="0 0 []"><img src="https://imagem-de-site.test/f.png"></p>`);
    document.querySelector(".doc-conteudo").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
  }, modo);
  await colar("fotos");
  await p.waitForTimeout(700);
  let imgs = await naTela();
  r.confere(imgs.length === 2 && imgs.every((i) => i.src === "data:image/png;base64," && i.larg === 60), `as fotos coladas não entraram: ${JSON.stringify(imgs)}`);
  await ctx.route("https://imagem-de-site.test/**", (rota) => rota.fulfill({ path: foto, contentType: "image/png", headers: { "access-control-allow-origin": "*" } }));
  await p.keyboard.press("Control+End");
  await colar("site");
  await p.waitForTimeout(900);
  imgs = await naTela();
  r.confere(imgs.length === 3 && imgs.every((i) => i.src.startsWith("data:image/") && i.larg > 0), `a imagem do site não ficou guardada: ${JSON.stringify(imgs)}`);
  r.confere((await p.locator('.doc-conteudo a[href^="javascript"]').count()) === 0, "ficou um link com código no documento");
  for (let i = fora.length - 1; i >= 0; i--) if (fora[i].startsWith("https://imagem-de-site.test/")) fora.splice(i, 1);

  const enviar = async (opcao) => {
    await p.locator('.cad-alto button[aria-haspopup="dialog"]').last().click();
    await p.waitForTimeout(300);
    const [d] = await Promise.all([
      p.waitForEvent("download", { timeout: 20000 }),
      p.locator(".cad-lista").getByRole("button", { name: opcao }).first().click(),
    ]);
    const onde = path.join(TMP, d.suggestedFilename());
    await d.saveAs(onde);
    return onde;
  };
  r.confere(fs.statSync(await enviar(/^PDF/)).size > 3000, "o PDF do documento saiu vazio");
  const word = await enviar(/^Word/);
  r.confere(fs.statSync(word).size > 2000, "o Word do documento saiu vazio");

  r.confere(fora.length === 0, `o Órbita chamou endereços de fora: ${[...new Set(fora)].join(", ")}`);
  await ctx.close();
}

// ── Roteiro 3: proteção e cópias ─────────────────────────────────────────────
async function restaurarNoInicio(r, arquivo, senha, palavras) {
  const ctx = await r.contexto();
  const p = await r.pagina(ctx);
  await p.getByRole("button", { name: "Já tenho um backup do Órbita" }).click();
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: "Escolher o arquivo" }).click()]);
  await fc.setFiles(arquivo);
  if (palavras) {
    await p.getByRole("button", { name: /6 palavras/ }).first().click();
    await digitarPalavras(p, palavras);
  } else await p.locator("input[type=password]").first().fill(senha);
  await p.getByRole("button", { name: "Restaurar", exact: true }).click();
  await p.getByRole("button", { name: "Abrir o Órbita" }).click({ timeout: 20000 });
  await hoje(p).waitFor();
  return { ctx, p };
}
async function protecao(r) {
  const ctx = await r.contexto();
  const p = await r.pagina(ctx);
  r.passo("primeira vez");
  await primeiraVez(p);
  await anotar(p, "Ideia protegida");
  await ir(p, "Agenda");
  await DADOS.find(([tela]) => tela === "Agenda")[1](p);

  r.passo("ligar o PIN");
  await ajuste(p, "Segurança");
  await conteudo(p).getByRole("button", { name: "Mudar" }).first().click();
  await janela(p).locator("label").filter({ hasText: /^PIN/ }).first().click();
  const pins = janela(p).locator("input[type=password], input[inputmode=numeric]");
  await pins.first().waitFor();
  for (let i = 0; i < (await pins.count()); i++) await pins.nth(i).fill(PIN);
  await janela(p).getByRole("button", { name: /^(Salvar|Continuar|Mudar|Usar)/ }).last().click();
  await p.waitForTimeout(1500);

  r.passo("ver a chave de recuperação");
  const palavras = await verPalavras(p, PIN);
  r.confere(palavras.length === 6, `li ${palavras.length} palavras em vez de 6`);

  r.passo("bloquear, PIN errado, PIN certo");
  await anotar(p, "Ideia antes de bloquear");
  await bloquearPeloBotao(p);
  await entrarComPin(p, "1111");
  await p.getByText("O PIN não confere").first().waitFor();
  await entrarComPin(p);
  await hoje(p).waitFor();
  r.confere(await temIdeia(p, "Ideia antes de bloquear"), "o que foi escrito logo antes de bloquear se perdeu");

  r.passo("recarregar pede o PIN");
  await p.reload();
  await entrarComPin(p);
  await hoje(p).waitFor();

  r.passo("abrir com as 6 palavras");
  await bloquearPeloBotao(p);
  await p.getByRole("button", { name: "Usar a chave de recuperação" }).click();
  await p.getByRole("button", { name: "Digitar as 6 palavras" }).click();
  await digitarPalavras(p, palavras);
  await p.getByRole("button", { name: "Abrir", exact: true }).click();
  await hoje(p).waitFor();

  r.passo("criar uma senha");
  await ajuste(p, "Segurança");
  await conteudo(p).getByRole("button", { name: "Criar uma senha (opcional)" }).click();
  await janela(p).getByLabel("PIN").fill(PIN);
  await janela(p).getByLabel("Senha nova").fill(SENHA);
  await janela(p).getByLabel("Digite a senha de novo").fill(SENHA);
  await janela(p).getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(1500);

  r.passo("fazer uma cópia");
  await anotar(p, "Ideia antes da cópia");
  await ajuste(p, "Backup");
  const chegou = p.waitForEvent("download", { timeout: 15000 });
  await conteudo(p).getByRole("button", { name: "Fazer backup agora" }).click();
  await janela(p).getByRole("button", { name: "Salvar a cópia" }).click();
  const copia = path.join(TMP, "copia.orbita-backup");
  await (await chegou).saveAs(copia);
  // O mesmo formato do Windows: ORBITABK + tamanho + cabeçalho JSON + banco trancado.
  const bruto = fs.readFileSync(copia);
  const cab = bruto.subarray(0, 8).toString() === "ORBITABK" ? JSON.parse(bruto.subarray(12, 12 + bruto.readUInt32LE(8)).toString()) : {};
  r.confere(cab.versao === 2 && cab.origem === "navegador" && !!cab.envelopes?.senha && !!cab.envelopes?.recuperacao, `cópia com formato inesperado: ${JSON.stringify(cab).slice(0, 120)}`);
  r.confere(!bruto.includes("Ideia antes da cópia"), "a cópia tem texto aberto");
  if (CRUZADO) {
    fs.mkdirSync(CRUZADO, { recursive: true });
    fs.copyFileSync(copia, path.join(CRUZADO, "do-navegador.orbita-backup"));
    fs.writeFileSync(path.join(CRUZADO, "do-navegador.json"), JSON.stringify({ senha: SENHA, palavras }));
  }
  await ctx.close();

  r.passo("restaurar num navegador limpo, com a senha");
  const a = await restaurarNoInicio(r, copia, SENHA);
  r.confere(await temIdeia(a.p, "Ideia antes da cópia"), "a cópia não trouxe tudo");
  await anotar(a.p, "Ideia depois de restaurar");
  await a.p.waitForTimeout(900);
  await a.p.reload();
  await a.p.getByLabel("Senha").fill(SENHA);
  await a.p.getByRole("button", { name: "Entrar" }).click();
  await hoje(a.p).waitFor();
  r.confere(await temIdeia(a.p, "Ideia depois de restaurar"), "o que foi escrito depois de restaurar se perdeu");
  await a.ctx.close();

  r.passo("restaurar num navegador limpo, com as 6 palavras");
  const c = await restaurarNoInicio(r, copia, null, palavras);
  r.confere(await temIdeia(c.p, "Ideia protegida"), "a cópia não trouxe tudo");

  r.passo("restaurar por cima dos dados");
  await anotar(c.p, "Ideia que vai sair");
  await ajuste(c.p, "Backup");
  await conteudo(c.p).getByRole("button", { name: "Restaurar um backup" }).click();
  const [fc] = await Promise.all([c.p.waitForEvent("filechooser"), janela(c.p).getByRole("button", { name: "Escolher o arquivo" }).click()]);
  await fc.setFiles(copia);
  await janela(c.p).locator("input[type=password]").fill(SENHA);
  await janela(c.p).getByRole("button", { name: "Restaurar", exact: true }).click();
  await c.p.getByRole("button", { name: "Abrir o Órbita" }).click({ timeout: 20000 });
  await hoje(c.p).waitFor();
  await ir(c.p, "Ideias");
  r.confere(!(await ve(c.p, "Ideia que vai sair", 700)), "restaurar por cima não trocou os dados");
  const g = await guardado(c.p);
  r.confere(g.chaves.some((k) => k.startsWith("antes-da-restauracao-")), "não ficou guardada a cópia do que havia antes");

  r.passo("apagar tudo deste aparelho");
  await ajuste(c.p, "Segurança");
  await conteudo(c.p).getByRole("button", { name: "Apagar tudo", exact: true }).click();
  await apagarTudo(r, c.p);
  await primeiraVez(c.p);
  r.confere(!(await temIdeia(c.p, "Ideia protegida")), "uma ideia voltou depois de apagar tudo");

  r.passo("quem perdeu o PIN e as palavras consegue recomeçar");
  await ajuste(c.p, "Segurança");
  await conteudo(c.p).getByRole("button", { name: "Mudar" }).first().click();
  await janela(c.p).locator("label").filter({ hasText: /^PIN/ }).first().click();
  const campos = janela(c.p).locator("input[type=password], input[inputmode=numeric]");
  await campos.first().waitFor();
  for (let i = 0; i < (await campos.count()); i++) await campos.nth(i).fill(PIN);
  await janela(c.p).getByRole("button", { name: /^(Salvar|Continuar|Mudar|Usar)/ }).last().click();
  await c.p.waitForTimeout(1200);
  await c.p.reload();
  await c.p.getByRole("button", { name: "Usar a chave de recuperação" }).click();
  await c.p.getByRole("button", { name: "Não tenho as palavras nem o arquivo" }).click();
  await apagarTudo(r, c.p);
  await c.p.getByRole("button", { name: nome("Começar") }).waitFor();
  await c.ctx.close();

  if (CRUZADO && fs.existsSync(path.join(CRUZADO, "do-windows.orbita-backup"))) {
    const w = JSON.parse(fs.readFileSync(path.join(CRUZADO, "do-windows.json"), "utf8"));
    for (const comPalavras of [false, true]) {
      r.passo(`abrir a cópia feita no Windows (${comPalavras ? "6 palavras" : "senha"})`);
      const x = await restaurarNoInicio(r, path.join(CRUZADO, "do-windows.orbita-backup"), w.senha, comPalavras ? w.palavras : null);
      r.confere(await temIdeia(x.p, "Ideia vinda do Windows"), "sem a ideia do Windows");
      await ir(x.p, "Agenda");
      r.confere(await ve(x.p, "Compromisso vindo do Windows"), "sem o compromisso do Windows");
      await x.ctx.close();
    }
  }
}
async function apagarTudo(r, p) {
  const botao = janela(p).getByRole("button", { name: "Apagar tudo", exact: true });
  r.confere(await botao.isDisabled(), "dá para apagar tudo sem marcar que entendeu");
  await janela(p).getByText("Entendi que não dá para desfazer.").click();
  await botao.click();
  await p.getByRole("button", { name: nome("Começar") }).waitFor();
  const g = await guardado(p);
  r.confere(g.chaves.every((k) => k === "dona"), `sobrou coisa depois de apagar tudo: ${g.chaves.join(", ")}`);
}
async function verPalavras(p, segredo) {
  await ajuste(p, "Segurança");
  await conteudo(p).getByRole("button", { name: "Ver a chave de recuperação" }).click();
  await janela(p).locator("input").first().fill(segredo);
  await janela(p).getByRole("button", { name: "Continuar" }).click();
  await p.waitForTimeout(1200);
  const linhas = (await janela(p).innerText()).split("\n").map((l) => l.trim());
  const palavras = linhas.filter((l, i) => /^[1-6]$/.test(linhas[i - 1] ?? "") && /^[a-zà-ú]+$/.test(l));
  await janela(p).getByRole("button", { name: /^(Fechar|Pronto)/ }).last().click();
  return palavras;
}
async function bloquearPeloBotao(p) {
  await p.getByRole("button", { name: "Tudo", exact: true }).first().click();
  await p.getByRole("button", { name: nome("Bloquear") }).first().click();
  await p.getByLabel("PIN").or(p.getByLabel("Senha")).first().waitFor();
}

// ── Roteiro 4: da versão anterior para a nova ────────────────────────────────
async function atualizacao(r, trocar) {
  const ctx = await r.contexto();
  let p = await r.pagina(ctx);
  r.passo("criar dados na versão anterior");
  await primeiraVez(p);
  await anotar(p, "Ideia da versão anterior");
  await ir(p, "Compras");
  await p.getByLabel("O que falta comprar?").fill("Feijão da versão anterior");
  await p.keyboard.press("Enter");
  await criarCaderno(p, "Caderno da versão anterior");
  const antes = await tracos(p);
  await sairDoCaderno(p);
  await p.waitForTimeout(1500);
  await p.close();

  r.passo("abrir com a versão nova");
  trocar();
  p = await r.pagina(ctx);
  await hoje(p).waitFor();
  r.confere(await temIdeia(p, "Ideia da versão anterior"), "sumiu a ideia");
  await ir(p, "Compras");
  r.confere(await ve(p, "Feijão da versão anterior"), "sumiu a compra");
  await ir(p, "Caderno");
  await conteudo(p).getByRole("button", { name: /Caderno da versão anterior/ }).first().click();
  await p.waitForTimeout(900);
  r.confere((await tracos(p)) >= antes, "sumiu o traço do caderno");
  await sairDoCaderno(p);

  r.passo("a lista do Hoje num banco antigo");
  await hoje(p).click();
  await p.getByLabel("Uma coisa para fazer hoje").fill("Regar na versão nova");
  await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Regar na versão nova: marcar que já fiz" }).waitFor();

  r.passo("escrever e abrir de novo");
  await anotar(p, "Ideia da versão nova");
  await p.waitForTimeout(1200);
  await p.reload();
  await hoje(p).waitFor();
  r.confere(await temIdeia(p, "Ideia da versão nova"), "sumiu a ideia nova");
  r.confere(await ve(p, "Ideia da versão anterior"), "sumiu a ideia antiga");
  r.confere((await guardado(p)).chaves.some((k) => k.startsWith("banco/")), "os dados não passaram para os pedaços");
  await ctx.close();
}

// ── Rodar ────────────────────────────────────────────────────────────────────
(async () => {
  const comeco = Date.now();
  let pasta4 = ANTES ? path.resolve(ANTES) : DIST;
  const s1 = await servir(PORTA, () => DIST);
  const s2 = ANTES ? await servir(PORTA + 1, () => pasta4) : null;
  const b = await playwright.chromium.launch({ headless: !MOSTRAR });
  const roteiros = [
    ["dia a dia", diaADia],
    ["lista", listaDoHoje],
    ["telas", telas],
    ["proteção", protecao],
    ["de fora", deFora],
    ...(ANTES ? [["atualização", (r) => atualizacao(r, () => { pasta4 = DIST; })]] : []),
  ].filter(([n]) => !SO.length || SO.includes(n));
  await Promise.all(roteiros.map(async ([n, fazer]) => {
    const r = new Roteiro(n, b, `http://localhost:${n === "atualização" ? PORTA + 1 : PORTA}/`);
    try {
      await fazer(r);
      console.log(`✓ ${n}: terminou`);
    } catch (e) {
      r.falhou(`o roteiro parou: ${String(e.message ?? e).split("\n").slice(0, 3).join(" ")}`);
      if (r.p && !r.p.isClosed()) await r.p.screenshot({ path: path.join(TMP, `${n}.png`) }).catch(() => {});
    }
  }));
  await b.close();
  s1.close();
  s2?.close();
  console.log(`\n══ ${problemas.length ? `${problemas.length} problema(s)` : "Tudo certo"} em ${Math.round((Date.now() - comeco) / 1000)} s ══`);
  for (const x of problemas) console.log("  " + x);
  if (problemas.length) console.log(`Fotos e arquivos em ${TMP}`);
  if (!ANTES) console.log("(sem --antes: não testei a passagem da versão anterior para esta)");
  process.exit(problemas.length ? 1 : 0);
})();
