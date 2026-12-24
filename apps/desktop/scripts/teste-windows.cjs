// Teste do Órbita num Windows de verdade (a máquina do GitHub). Instala como uma pessoa
// instalaria e mexe na tela de verdade, pela porta de depuração do WebView2.
//
// Uso (só no Windows, como administrador; o workflow "Instalador Windows" chama com alvo "loja" ou "teste"):
//   node teste-windows.cjs --novo <instalador novo.exe> --antes <instalador publicado.exe> --pacote <orbita.msix> --fotos <pasta>
//
// Roteiros, um depois do outro (há uma só tela):
//   instalador   instala a versão publicada, cria dados, atualiza por cima e confere que nada sumiu
//   janela       abrir duas vezes não cria dois; perto do relógio; abrir de novo traz a janela
//   telas        todas as telas e abas, sem erro, com fotos
//   loja         instala o pacote da loja ao lado: os dados vêm junto; desinstala e instala de novo: continuam lá
//   sem a peça   esconde o MSVCP140.dll (que não vem com o Windows) e confere que o Órbita abre assim mesmo

const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { chromium } = require("playwright-core");

const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? path.resolve(process.argv[i + 1]) : null; };
const NOVO = arg("--novo"), ANTES = arg("--antes"), PACOTE = arg("--pacote"), FOTOS = arg("--fotos") ?? path.resolve("fotos");
const PORTA = 9222;
const VERSAO = require("../src-tauri/tauri.conf.json").version;
const EXE = path.join(process.env.LOCALAPPDATA, "Órbita", "orbita.exe");
const DADOS = path.join(process.env.APPDATA, "br.com.arcano3.orbita");
const DADOS_LOJA = path.join(os.homedir(), ".orbita");
fs.mkdirSync(FOTOS, { recursive: true });

const problemas = [];
let etapa = "início";
const passo = (n) => { etapa = n; console.log(`· ${n}`); };
const falhou = (m) => { problemas.push(`${etapa}: ${m}`); console.log(`  ✗ ${m}`); };
const confere = (certo, m) => (certo ? console.log(`  ✓ ${m}`) : falhou(`NÃO: ${m}`));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ps = (comando) => execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `$ProgressPreference='SilentlyContinue'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; ${comando}`], { encoding: "utf8" }).trim();
const processos = () => Number(ps("@(Get-Process orbita -ErrorAction SilentlyContinue).Count"));

/** Foto da tela inteira do Windows (mostra a moldura da janela, a barra de tarefas e os avisos). */
function fotoDoWindows(nome) {
  const arquivo = path.join(FOTOS, `${nome}.png`).replace(/'/g, "''");
  try {
    ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${arquivo}')`);
  } catch (e) { console.log(`  (sem foto do Windows: ${String(e.message).split("\n")[0]})`); }
}

const responde = () => new Promise((ok) => {
  const q = http.get({ host: "127.0.0.1", port: PORTA, path: "/json/version", timeout: 1000 }, (r) => (r.resume(), ok(true)));
  q.on("error", () => ok(false)); q.on("timeout", () => (q.destroy(), ok(false)));
});

let navegador = null;
/** Liga-se à janela do Órbita que está aberta. */
async function ligar(segundos = 45) {
  const fim = Date.now() + segundos * 1000;
  while (Date.now() < fim && !(await responde())) await espera(500);
  if (!(await responde())) { fotoDoWindows(`nao-abriu-${Date.now()}`); throw new Error(`o Órbita não abriu em ${segundos} s (processos: ${processos()})`); }
  navegador = await chromium.connectOverCDP(`http://127.0.0.1:${PORTA}`);
  while (Date.now() < fim) {
    const p = navegador.contexts().flatMap((c) => c.pages()).find((x) => /tauri/.test(x.url()));
    if (p) {
      p.setDefaultTimeout(8000);
      p.on("pageerror", (e) => falhou(`erro na página: ${String(e).slice(0, 300)}`));
      p.on("console", (m) => m.type() === "error" && falhou(`console: ${m.text().slice(0, 300)}`));
      return p;
    }
    await espera(300);
  }
  throw new Error("achei o WebView2, mas não a tela do Órbita");
}
async function fechar() {
  await navegador?.close().catch(() => {});
  navegador = null;
  ps("Get-Process orbita -ErrorAction SilentlyContinue | ForEach-Object { [void]$_.CloseMainWindow() }");
  for (let i = 0; i < 40 && processos() > 0; i++) await espera(250);
  const sobrou = processos();
  if (sobrou) { falhou("fechar a janela não encerrou o Órbita"); ps("Stop-Process -Name orbita -Force -ErrorAction SilentlyContinue"); }
  for (let i = 0; i < 40 && (await responde()); i++) await espera(250);
}
const abrir = (exe) => spawn(exe, [], { detached: true, stdio: "ignore" }).unref();
const instalar = (exe) => execFileSync(exe, ["/S"], { stdio: "inherit" });

const nome = (t) => new RegExp(`^${t}`);
const conteudo = (p) => p.locator(".conteudo");
const hoje = (p) => p.getByRole("button", { name: "Hoje", exact: true }).first();
async function ir(p, tela) {
  await p.getByRole("button", { name: "Tudo", exact: true }).first().click();
  await conteudo(p).getByRole("button", { name: nome(tela) }).first().click();
  await espera(300);
}
async function primeiraVez(p) {
  await p.getByRole("button", { name: nome("Começar") }).click();
  await p.getByRole("button", { name: nome("Escolher tudo") }).click();
  await p.getByRole("button", { name: nome("Abrir o Órbita") }).click();
  await hoje(p).waitFor();
}
async function anotar(p, texto) {
  await p.locator(".anotar-campo").fill(texto);
  await p.keyboard.press("Enter");
  await espera(600);
}
async function temIdeia(p, texto) {
  await ir(p, "Ideias");
  return conteudo(p).getByText(texto).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
}
const versaoAberta = (p) => p.evaluate(async () => (await window.__TAURI_INTERNALS__.invoke("plugin:app|version")));
const foto = (p, n) => p.screenshot({ path: path.join(FOTOS, `${n}.png`) }).catch((e) => console.log(`  (sem foto ${n}: ${e.message.split("\n")[0]})`));

async function instalador() {
  if (ANTES) {
    passo("instalador: a versão publicada, pela primeira vez");
    instalar(ANTES);
    abrir(EXE);
    let p = await ligar();
    await primeiraVez(p);
    await anotar(p, "Ideia da versão antiga");
    confere(await temIdeia(p, "Ideia da versão antiga"), "guardou uma ideia na versão antiga");
    console.log(`  versão antiga: ${await versaoAberta(p)}`);
    await fechar();
  }
  passo("instalador: a versão nova por cima");
  instalar(NOVO);
  abrir(EXE);
  const p = await ligar();
  if (!ANTES) { await primeiraVez(p); await anotar(p, "Ideia da versão antiga"); }
  await hoje(p).waitFor({ timeout: 15000 });
  confere((await versaoAberta(p)) === VERSAO, `abriu a versão ${VERSAO}`);
  confere(await temIdeia(p, "Ideia da versão antiga"), "a ideia de antes continua lá");
  fotoDoWindows("1-instalador");
  return p;
}

async function umaJanela(p) {
  passo("janela: abrir de novo não cria outro Órbita");
  abrir(EXE);
  await espera(4000);
  confere(processos() === 1, "continua um só Órbita aberto");
  passo("janela: ficar perto do relógio");
  await ir(p, "Ajustes");
  await conteudo(p).getByRole("button", { name: nome("Janela e atualizações") }).first().click();
  await conteudo(p).locator(".interruptor").first().click();
  await espera(500);
  await foto(p, "2-ajustes-janela");
  ps("Get-Process orbita | ForEach-Object { [void]$_.CloseMainWindow() }");
  await espera(2500);
  // As janelas do Órbita que o Windows dá como visíveis, com nome e tamanho. Peças do Tauri também abrem
  // janelas próprias, de tamanho zero ou sem nome: por isso a conta é só da que se chama Órbita.
  const janelas = () => ps(`
    Add-Type -TypeDefinition 'using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
      public static class Olho {
        delegate bool Cada(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] static extern bool EnumWindows(Cada c, IntPtr l);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder t, int n);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
        struct R { public int a, b, c, d; }
        public static string Ver(uint quem) { var l = new List<string>();
          EnumWindows((h, x) => { uint p; GetWindowThreadProcessId(h, out p); if (p == quem && IsWindowVisible(h)) { var t = new StringBuilder(200); GetWindowText(h, t, 200); R r; GetWindowRect(h, out r); l.Add((t.ToString() == "\u00D3rbita" ? "ORBITA" : "outra:" + t) + " " + (r.c - r.a) + "x" + (r.d - r.b)); } return true; }, IntPtr.Zero);
          return string.Join(" | ", l); } }'
    Get-Process orbita | ForEach-Object { [Olho]::Ver([uint32]$_.Id) }`);
  const visivel = () => /ORBITA/.test(janelas());
  console.log(`  escondido: ${processos()} aberto(s); janelas: ${janelas() || "nenhuma"}`);
  confere(processos() === 1 && !visivel(), "fechar escondeu a janela e o Órbita continuou");
  fotoDoWindows("3-perto-do-relogio");
  abrir(EXE);
  await espera(3500);
  confere(processos() === 1 && visivel(), "abrir de novo trouxe a janela que já existia");
  await conteudo(p).locator(".interruptor").first().click();
  await espera(500);
  const cabe = await p.evaluate(() => ({ janela: window.outerHeight, tela: screen.availHeight }));
  confere(cabe.janela <= cabe.tela + 16, `a janela cabe na tela (${cabe.janela} de ${cabe.tela})`);
}

async function telas(p) {
  passo("telas: a regra que barra código de fora");
  const regra = await p.evaluate(async () => {
    // Um instante depois: o que o teste roda direto passa por cima da regra, e o que a página roda não.
    const montou = await new Promise((ok) => setTimeout(() => { try { new Function("return 1")(); ok(true); } catch { ok(false); } }, 50));
    // Um motorzinho vazio: é o jeito das peças que abrem as letras do PDF. Se a regra barrar, o PDF não sai.
    return { montou, motor: await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).then(() => true, () => false) };
  });
  confere(!regra.montou, "código montado na hora não roda");
  confere(regra.motor, "as peças do PDF podem rodar");
  passo("telas: todas, com as abas");
  for (const tela of ["Organização", "Ideias", "Projetos", "Agenda", "Rotinas", "Foco", "Dinheiro", "Saúde", "Compras", "Estudos", "Pets", "Leitura", "Lazer", "Caderno", "Aparência", "Ajustes", "Ajuda"]) {
    etapa = `telas: ${tela}`;
    try {
      await ir(p, tela);
      await foto(p, `tela-${tela}`);
      const abas = conteudo(p).getByRole("tab");
      for (let i = 1; i < (await abas.count()); i++) await abas.nth(i).click();
      confere((await p.getByText("Esta tela parou").count()) === 0, `${tela} abriu`);
    } catch (e) { falhou(e.message.split("\n")[0]); await foto(p, `erro-${tela}`); }
  }
  await hoje(p).click();
  await foto(p, "tela-Hoje");
}

async function loja() {
  const familia = () => ps("(Get-AppxPackage OrbitaTeste).PackageFamilyName");
  const abrirLoja = () => spawn("explorer.exe", [`shell:AppsFolder\\${familia()}!Orbita`], { detached: true, stdio: "ignore" }).unref();
  passo("loja: instalar o pacote ao lado do outro");
  ps(`Add-AppxPackage -Path '${PACOTE}'`);
  confere(!!familia(), "o Windows aceitou o pacote");
  abrirLoja();
  let p = await ligar();
  await hoje(p).waitFor({ timeout: 20000 });
  const i = await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("instalacao"));
  confere(i.loja === true, "o Órbita percebeu que veio da loja");
  confere(i.dados === "veio", `os dados do outro vieram (${i.dados})`);
  confere(await p.getByText("vieram junto").first().isVisible().catch(() => false), "ele conta que os dados vieram");
  confere(await temIdeia(p, "Ideia da versão antiga"), "a ideia de antes está no Órbita da loja");
  confere(fs.existsSync(path.join(DADOS_LOJA, "orbita.db")), `os dados ficam em ${DADOS_LOJA}`);
  fotoDoWindows("4-loja");
  await p.getByRole("button", { name: "Entendi" }).click();
  await ir(p, "Ajustes");
  await conteudo(p).getByRole("button", { name: nome("Janela e atualizações") }).first().click();
  confere(await conteudo(p).getByText("veio da loja da Microsoft").first().isVisible(), "Ajustes diz que quem atualiza é a loja");
  confere((await conteudo(p).getByRole("button", { name: "Procurar atualização" }).count()) === 0, "não oferece o atualizador próprio");
  await foto(p, "5-loja-ajustes");
  passo("loja: aviso do Windows");
  await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("avisar", { titulo: "Consulta <às 15h>", corpo: "Daqui a 10 minutos & perto" }));
  await espera(1500);
  fotoDoWindows("6-loja-aviso");
  const avisos = ps(`[void][Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]; @([Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('${familia()}!Orbita')).Count`);
  confere(Number(avisos) >= 1, `o aviso chegou ao Windows (${avisos})`);
  passo("loja: escrever aqui não mexe no outro");
  const antes = fs.statSync(path.join(DADOS, "orbita.db")).mtimeMs;
  await anotar(p, "Ideia da loja");
  confere(await temIdeia(p, "Ideia da loja"), "guardou uma ideia nova");
  await fechar();
  confere(fs.statSync(path.join(DADOS, "orbita.db")).mtimeMs === antes, "o banco do outro Órbita não mudou");
  passo("loja: desinstalar e instalar de novo");
  ps("Get-AppxPackage OrbitaTeste | Remove-AppxPackage");
  confere(!familia() && fs.existsSync(path.join(DADOS_LOJA, "cofre.json")), "desinstalou, e os dados ficaram");
  ps(`Add-AppxPackage -Path '${PACOTE}'`);
  abrirLoja();
  p = await ligar();
  await hoje(p).waitFor({ timeout: 20000 });
  confere(await temIdeia(p, "Ideia da loja"), "ao voltar, está tudo lá");
  await fechar();
  passo("loja: o do instalador continua inteiro");
  abrir(EXE);
  p = await ligar();
  await hoje(p).waitFor({ timeout: 20000 });
  confere(await temIdeia(p, "Ideia da versão antiga"), "o outro Órbita abre com os dados dele");
  await fechar();
}

/** Um Windows recém-instalado não tem o MSVCP140.dll. Aqui ele é escondido por um instante. */
async function semAPeca() {
  passo("sem a peça: Windows sem o MSVCP140.dll");
  const pasta = path.join(process.env.SystemRoot, "System32");
  const pecas = ["msvcp140.dll", "vcruntime140.dll", "vcruntime140_1.dll"].map((f) => path.join(pasta, f)).filter(fs.existsSync);
  for (const f of pecas) ps(`takeown /f '${f}' /a | Out-Null; icacls '${f}' /grant '*S-1-5-32-544:F' | Out-Null; Rename-Item '${f}' '${path.basename(f)}.escondido' -Force`);
  try {
    confere(!pecas.some(fs.existsSync), `peças escondidas: ${pecas.map((f) => path.basename(f)).join(", ") || "nenhuma"}`);
    abrir(EXE);
    const p = await ligar(30);
    await hoje(p).waitFor({ timeout: 20000 });
    confere(true, "o Órbita abre sem elas");
    await fechar();
  } finally {
    for (const f of pecas) fs.renameSync(`${f}.escondido`, f);
  }
}

(async () => {
  // Abre a porta de depuração só para o orbita.exe, só nesta máquina de teste.
  for (const raiz of ["HKLM", "HKCU"]) ps(`$k='${raiz}:\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments'; New-Item $k -Force | Out-Null; New-ItemProperty $k -Name 'orbita.exe' -Value '--remote-debugging-port=${PORTA}' -Force | Out-Null`);
  const roteiro = async (f) => {
    try { await f(); } catch (e) {
      falhou(String(e.stack ?? e).split("\n").slice(0, 3).join(" | "));
      fotoDoWindows(`erro-${etapa.replace(/[^\p{L}\d]+/gu, "-")}`);
      await navegador?.close().catch(() => {});
      navegador = null;
      ps("Stop-Process -Name orbita -Force -ErrorAction SilentlyContinue");
      await espera(1500);
    }
  };
  await roteiro(async () => { const p = await instalador(); await umaJanela(p); await telas(p); await fechar(); });
  if (PACOTE) await roteiro(loja);
  await roteiro(semAPeca);
  console.log(problemas.length ? `\n${problemas.length} problema(s):\n- ${problemas.join("\n- ")}` : "\nTudo certo no Windows.");
  process.exit(problemas.length ? 1 : 0);
})();
