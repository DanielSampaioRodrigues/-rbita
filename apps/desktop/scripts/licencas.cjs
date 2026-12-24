// Junta as licenças de tudo o que vai dentro do Órbita (as peças da tela e as do motor) em
// src/ajuda/licencas.json, que a Ajuda > Sobre mostra. Rodar depois de trocar dependências:
//   node scripts/licencas.cjs
const { execFileSync } = require("node:child_process");
const fs = require("node:fs"), path = require("node:path");
const raiz = path.join(__dirname, "..");
const rodar = (c, a) => JSON.parse(execFileSync(c, a, { cwd: raiz, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "inherit"] }).toString());

const ARQUIVO = /^(licen[cs][ea]|copying|notice|copyright|ofl|unlicense)([-_.].*)?$/i;
const textosDe = (pasta) => {
  let nomes = [];
  try { nomes = fs.readdirSync(pasta).filter((n) => ARQUIVO.test(n) && fs.statSync(path.join(pasta, n)).isFile()).sort(); } catch { return ""; }
  return nomes.map((n) => fs.readFileSync(path.join(pasta, n), "utf8").replace(/\r\n?/g, "\n").trim()).filter(Boolean).join("\n\n----------\n\n");
};

/** Bibliotecas em C que vêm dentro de uma peça do motor: a licença fica numa pasta de dentro. */
const deDentro = (pasta) => {
  const extra = [];
  for (const sub of ["whisper.cpp", "openssl"]) { const x = textosDe(path.join(pasta, sub)); if (x) extra.push(x); }
  const cifra = path.join(pasta, "sqlcipher/sqlcipher.c");
  if (fs.existsSync(cifra)) {
    const x = /\*\* Copyright \(c\) [\d-]+, ZETETIC LLC[\s\S]*?SUCH DAMAGE\./.exec(fs.readFileSync(cifra, "utf8"));
    if (!x) throw new Error("não achei a licença do SQLCipher");
    extra.push(`SQLCipher\n\n${x[0].replace(/^\*\* ?/gm, "")}`);
  }
  return extra.join("\n\n----------\n\n");
};

const pecas = new Map();
const por = (nome, versao, licenca, pasta, autores) => {
  const chave = `${nome}@${versao}`;
  if (!pecas.has(chave)) pecas.set(chave, { nome, versao, licenca: licenca || "ver texto", texto: [textosDe(pasta), deDentro(pasta)].filter(Boolean).join("\n\n----------\n\n") || autores || "" });
};

// Peças da tela.
for (const [licenca, lista] of Object.entries(rodar("pnpm", ["licenses", "list", "--prod", "--json"])))
  for (const p of lista) p.paths.forEach((pasta, i) => por(p.name, p.versions[i] ?? p.versions[0], licenca, pasta, `Copyright (c) ${p.author || `os autores de ${p.name}`}. ${p.homepage ?? ""}`));

// Peças do motor: só as que entram no programa (não as de montagem nem as de teste).
for (const [manifesto, alvo] of [["src-tauri/Cargo.toml", "x86_64-pc-windows-msvc"], ["../../crates/motor-web/Cargo.toml", "wasm32-unknown-unknown"]]) {
  const m = rodar("cargo", ["metadata", "--format-version", "1", "--locked", "--filter-platform", alvo, "--manifest-path", manifesto]);
  const nos = new Map(m.resolve.nodes.map((n) => [n.id, n])), pacotes = new Map(m.packages.map((p) => [p.id, p]));
  const visto = new Set(), fila = [m.resolve.root];
  while (fila.length) {
    const id = fila.pop();
    if (visto.has(id)) continue;
    visto.add(id);
    for (const d of nos.get(id).deps) if (d.dep_kinds.some((k) => k.kind === null) || /-src$/.test(pacotes.get(d.pkg).name)) fila.push(d.pkg); // "-src": código que entra inteiro
  }
  for (const id of visto) {
    const p = pacotes.get(id);
    if (!p.source) continue; // nosso
    por(p.name, p.version, p.license, path.dirname(p.manifest_path), `Copyright (c) ${p.authors.map((a) => a.replace(/\s*<.*?>/, "")).join(", ") || `os autores de ${p.name}`}. ${p.repository ?? ""}`);
  }
}

// O que está dentro do repositório e não veio por pacote.
const fonte = path.join(raiz, "src/fontes/opendyslexic");
por("OpenDyslexic (fonte)", "", "OFL-1.1", fonte);
for (const [nome, arq] of [["Estilo de citação ABNT (Citation Style Language)", "associacao-brasileira-de-normas-tecnicas.csl"], ["Estilo de citação Vancouver (Citation Style Language)", "vancouver.csl"], ["Termos em português (Citation Style Language)", "locales-pt-BR.xml"]]) {
  const x = fs.readFileSync(path.join(raiz, "src/caderno/editor/csl", arq), "utf8");
  const autores = [...x.matchAll(/<(author|contributor|translator)>\s*<name>([^<]+)<\/name>/g)].map((m) => m[2]);
  por(nome, "", "CC-BY-SA-3.0", "", `${autores.length ? `Autores: ${autores.join(", ")}. ` : ""}${/<rights[^>]*>([^<]+)</.exec(x)?.[1] ?? ""} http://creativecommons.org/licenses/by-sa/3.0/`);
}

// Textos iguais ficam uma vez só.
const textos = [], indice = new Map();
const lista = [...pecas.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.versao.localeCompare(b.versao)).map(({ texto, ...p }) => {
  if (!texto) return { ...p, texto: -1 };
  if (!indice.has(texto)) indice.set(texto, textos.push(texto) - 1);
  return { ...p, texto: indice.get(texto) };
});
fs.writeFileSync(path.join(raiz, "src/ajuda/licencas.json"), `${JSON.stringify({ pecas: lista, textos }, null, 1)}\n`);
console.log(`${lista.length} peças, ${textos.length} textos; sem texto: ${lista.filter((p) => p.texto < 0).map((p) => p.nome).join(", ") || "nenhuma"}`);
