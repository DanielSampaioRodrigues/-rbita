// Cofre da versão de navegador (iPad). Mesma ideia do cofre nativo
// (src-tauri/src/cofre): uma chave aleatória dos dados, que nunca é gravada
// aberta, trancada de até três jeitos:
// - pela senha (opcional);
// - pelas 6 palavras da chave de recuperação (sempre existe);
// - pelo aparelho (opcional): PIN ou abrir direto, com uma chave que o
//   navegador guarda e não deixa ser copiada (CryptoKey não extraível).
// Usa a criptografia do próprio navegador (WebCrypto): PBKDF2-SHA-256 para
// derivar a chave de uma senha e AES-GCM para trancar. Nada sai do aparelho.

/** Iterações do PBKDF2 (recomendação atual da OWASP para SHA-256). */
export const ITERACOES = 600_000;

export interface Envelope {
  sal: Uint8Array;
  iv: Uint8Array;
  cifra: Uint8Array;
  iteracoes: number;
}

export interface Trancado {
  iv: Uint8Array;
  cifra: Uint8Array;
}

/** O que fica guardado no aparelho sobre o cofre (só envelopes). */
export interface ArquivoCofreWeb {
  versao: 1;
  id: string;
  modo: "pin" | "senha" | "direto";
  /** Envelope da senha para o dia a dia (PBKDF2). Falta quando o cofre veio de um backup aberto
   *  com as 6 palavras: aí a senha abre pelo envelope portátil e este é criado na primeira vez. */
  senha?: Envelope;
  /** Envelope das 6 palavras para o dia a dia (PBKDF2). Pode faltar pelo mesmo motivo. */
  recuperacao?: Envelope;
  /** PIN ou abrir direto: a chave dos dados trancada pela chave do aparelho. */
  aparelho?: { trancado: Trancado; pin: boolean; sal?: Uint8Array; erradas: number };
  /** As 6 palavras, trancadas com a chave dos dados (para mostrar em Ajustes). Sem elas, valem as
   *  guardadas dentro do banco (tabela config, como no Windows). */
  palavras?: Trancado;
  /** Envelopes que viajam no backup, iguais aos do Windows (Argon2id + XChaCha20-Poly1305, em JSON;
   *  ver src-tauri/src/portatil.rs). Criados pelo motor, que tem o mesmo código Rust. */
  portateis?: Portateis;
}

/** Um envelope portátil, no JSON do Windows (`{kdf, sal, nonce, cifra}` em hexadecimal). */
export type EnvelopePortatil = Record<string, unknown>;
export interface Portateis {
  senha?: EnvelopePortatil;
  recuperacao?: EnvelopePortatil;
}

const codificador = new TextEncoder();
const decodificador = new TextDecoder();
const texto = (s: string) => codificador.encode(s);

// Algumas versões do TypeScript tipam o ArrayBuffer do Uint8Array como
// "ArrayBufferLike"; o WebCrypto quer um BufferSource. Esta conversão é só de tipo.
const buf = (u: Uint8Array) => u as unknown as BufferSource;

export function aleatorio(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

async function derivar(segredo: string, sal: Uint8Array, iteracoes: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", buf(texto(segredo)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: buf(sal), iterations: iteracoes },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function trancar(chave: CryptoKey, dados: Uint8Array, rotulo: string): Promise<Trancado> {
  const iv = aleatorio(12);
  const cifra = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: buf(iv), additionalData: buf(texto(rotulo)) }, chave, buf(dados)));
  return { iv, cifra };
}

/** Destranca; devolve null se a chave ou o rótulo estiverem errados. */
export async function destrancar(chave: CryptoKey, t: Trancado, rotulo: string): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(t.iv), additionalData: buf(texto(rotulo)) }, chave, buf(t.cifra)));
  } catch {
    return null;
  }
}

/** Tranca a chave dos dados com um segredo (senha ou palavras). */
export async function envelopar(segredo: string, chaveDados: Uint8Array, rotulo: string): Promise<Envelope> {
  const sal = aleatorio(16);
  const k = await derivar(segredo, sal, ITERACOES);
  const t = await trancar(k, chaveDados, rotulo);
  return { sal, ...t, iteracoes: ITERACOES };
}

export async function abrirEnvelope(segredo: string, e: Envelope, rotulo: string): Promise<Uint8Array | null> {
  const k = await derivar(segredo, e.sal, e.iteracoes);
  return destrancar(k, e, rotulo);
}

/** A chave dos dados como CryptoKey (para trancar e destrancar os dados). */
export function chaveDosDados(bruta: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", buf(bruta), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

/** O rótulo do banco inteiro num valor só (até a 0.59) e dos backups antigos do navegador. */
export const rotuloDados = (id: string) => `orbita-dados-v1:${id}`;

export async function trancarTexto(chave: CryptoKey, s: string, rotulo: string): Promise<Trancado> {
  return trancar(chave, texto(s), rotulo);
}

export async function destrancarTexto(chave: CryptoKey, t: Trancado, rotulo: string): Promise<string | null> {
  const b = await destrancar(chave, t, rotulo);
  return b ? decodificador.decode(b) : null;
}

// ── Armazenamento no aparelho (IndexedDB) ──────────────────────────────────────

const BANCO = "orbita";
const LOJA = "guardado";

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(LOJA);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let banco: Promise<IDBDatabase> | null = null;
const db = () => (banco ??= abrirBanco());

export async function ler<T>(chave: string): Promise<T | undefined> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = d.transaction(LOJA, "readonly").objectStore(LOJA).get(chave);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

/** Vários valores de uma vez, na ordem pedida. */
export async function lerVarios<T>(chaves: string[]): Promise<(T | undefined)[]> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(LOJA, "readonly"), loja = tx.objectStore(LOJA);
    const pedidos = chaves.map((c) => loja.get(c));
    tx.oncomplete = () => resolve(pedidos.map((p) => p.result as T | undefined));
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("A leitura parou no meio."));
  });
}

export async function listarChaves(): Promise<string[]> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = d.transaction(LOJA, "readonly").objectStore(LOJA).getAllKeys();
    req.onsuccess = () => resolve(req.result.map(String));
    req.onerror = () => reject(req.error);
  });
}

/** Outra aba passou a usar os dados: esta não grava mais nada (ver umaAba.ts). */
export class OutraAba extends Error {
  constructor() { super("Os dados estão em uso em outra aba."); this.name = "OutraAba"; }
}
let minhaMarca: string | null = null;

/** Esta aba passa a ser a dona do banco: a antiga, se ainda existir, não grava mais. */
export async function assumirBanco(): Promise<void> {
  const marca = crypto.randomUUID();
  minhaMarca = null;
  await gravar("dona", marca);
  minhaMarca = marca;
}

export const gravar = (chave: string, valor: unknown) => gravarTudo([[chave, valor]]);

/** Grava e apaga vários valores de uma vez: ou entra tudo, ou nada muda. */
export function gravarTudo(valores: [string, unknown][], apagar: string[] = []): Promise<void> {
  return mexer((loja) => {
    for (const [chave, valor] of valores) loja.put(valor, chave);
    for (const chave of apagar) loja.delete(chave);
  });
}

/** Apaga tudo o que o Órbita guardou neste navegador. A marca de dona fica: outra aba não volta a gravar. */
export const apagarTudoGuardado = () => mexer((loja) => {
  loja.clear();
  if (minhaMarca) loja.put(minhaMarca, "dona");
});

/** Apaga todos os valores cuja chave começa assim. */
export const apagarComeco = (comeco: string) => mexer((loja) => void loja.delete(IDBKeyRange.bound(comeco, comeco + "\uffff")));

async function mexer(fazer: (loja: IDBObjectStore) => void): Promise<void> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(LOJA, "readwrite"), loja = tx.objectStore(LOJA);
    let outra = false, erro: unknown = null;
    tx.oncomplete = () => resolve();
    // O motivo (falta de espaço, por exemplo) vem no pedido que falhou; a transação só cai depois.
    tx.onerror = (e) => { erro ??= (e.target as IDBRequest | null)?.error ?? null; };
    tx.onabort = () => reject(outra ? new OutraAba() : (tx.error ?? erro ?? new Error("A gravação parou no meio.")));
    // Um valor recusado na hora (grande demais, por exemplo) não pode deixar metade gravada.
    const tentar = () => { try { fazer(loja); } catch (e) { erro = e; tx.abort(); } };
    if (!minhaMarca) return tentar();
    // Na mesma transação: confere a dona e só então grava (nenhuma outra aba entra no meio).
    const dona = loja.get("dona");
    dona.onsuccess = () => {
      if (dona.result === minhaMarca) tentar();
      else { outra = true; tx.abort(); }
    };
  });
}

/** A chave do aparelho: criada uma vez, guardada sem poder ser copiada. */
export async function chaveDoAparelho(criarSeFaltar: boolean): Promise<CryptoKey | null> {
  const existente = await ler<CryptoKey>("chave-aparelho");
  if (existente || !criarSeFaltar) return existente ?? null;
  const nova = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await gravar("chave-aparelho", nova);
  return nova;
}

const ROTULO_APARELHO = "orbita-aparelho-v1";
const ROTULO_PIN = "orbita-pin-v1";

/** Tranca a chave dos dados pelo aparelho. Com PIN, tranca duas vezes: pelo PIN
 *  e depois pela chave do aparelho (copiar os dados para outro lugar não basta). */
export async function trancarAparelho(chaveDados: Uint8Array, pin: string | null): Promise<NonNullable<ArquivoCofreWeb["aparelho"]>> {
  const k = await chaveDoAparelho(true);
  if (!k) throw new Error("sem chave do aparelho");
  if (pin === null) return { trancado: await trancar(k, chaveDados, ROTULO_APARELHO), pin: false, erradas: 0 };
  const sal = aleatorio(16);
  const porPin = await trancar(await derivar(pin, sal, ITERACOES), chaveDados, ROTULO_PIN);
  const junto = new Uint8Array(12 + porPin.cifra.length);
  junto.set(porPin.iv, 0);
  junto.set(porPin.cifra, 12);
  return { trancado: await trancar(k, junto, ROTULO_APARELHO), pin: true, sal, erradas: 0 };
}

/** Destranca pelo aparelho. "sem-chave" quando o navegador perdeu a chave do aparelho. */
export async function abrirAparelho(a: NonNullable<ArquivoCofreWeb["aparelho"]>, pin: string | null): Promise<Uint8Array | null | "sem-chave"> {
  const k = await chaveDoAparelho(false);
  if (!k) return "sem-chave";
  const dentro = await destrancar(k, a.trancado, ROTULO_APARELHO);
  if (!dentro) return "sem-chave";
  if (!a.pin) return dentro;
  if (pin === null || !a.sal) return null;
  return destrancar(await derivar(pin, a.sal, ITERACOES), { iv: dentro.subarray(0, 12), cifra: dentro.subarray(12) }, ROTULO_PIN);
}

/** Pede ao navegador para não apagar os dados quando faltar espaço. */
export function pedirArmazenamentoPersistente(): void {
  void navigator.storage?.persist?.().catch(() => {});
}

// ── Base64 (para o arquivo de backup) ──────────────────────────────────────────

export function paraBase64(b: Uint8Array): string {
  let s = "";
  const passo = 0x8000;
  for (let i = 0; i < b.length; i += passo) s += String.fromCharCode(...b.subarray(i, i + passo));
  return btoa(s);
}

export function deBase64(s: string): Uint8Array {
  const bin = atob(s);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
