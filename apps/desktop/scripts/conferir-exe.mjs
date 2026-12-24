// Confere se o programa do Windows só depende de peças que vêm com o próprio Windows.
// Uma dependência a mais (como o MSVCP140.dll, até a 0.60.0) só aparece no computador
// de quem não a tem: o Órbita simplesmente não abre.
// Uso: node conferir-exe.mjs <orbita.exe>
import { readFileSync } from "node:fs";

const DO_WINDOWS = new Set(
  ("kernel32 kernelbase user32 gdi32 advapi32 shell32 ole32 oleaut32 combase ntdll shlwapi shcore comctl32 comdlg32 imm32 dwmapi uxtheme " +
   "bcrypt bcryptprimitives crypt32 cryptbase secur32 ws2_32 iphlpapi winhttp userenv version winmm mmdevapi avrt propsys rpcrt4 setupapi " +
   "cfgmgr32 powrprof psapi dbghelp netapi32 normaliz ucrtbase runtimeobject wtsapi32 dxgi d3d11 dcomp uiautomationcore").split(" ").map((n) => `${n}.dll`),
);

/** Nomes das DLLs que o Windows precisa achar para abrir o programa (tabela de importação do PE). */
export function dependencias(b) {
  const pe = b.readUInt32LE(0x3c);
  if (b.toString("latin1", pe, pe + 4) !== "PE\0\0") throw new Error("Não é um programa do Windows.");
  const secoes = b.readUInt16LE(pe + 6), opcional = pe + 24, tamanho = b.readUInt16LE(pe + 20);
  const diretorios = opcional + (b.readUInt16LE(opcional) === 0x20b ? 112 : 96);
  const lugar = (rva) => {
    for (let i = 0; i < secoes; i++) {
      const s = opcional + tamanho + i * 40, inicio = b.readUInt32LE(s + 12), cheio = Math.max(b.readUInt32LE(s + 8), b.readUInt32LE(s + 16));
      if (rva >= inicio && rva < inicio + cheio) return rva - inicio + b.readUInt32LE(s + 20);
    }
    throw new Error("Endereço fora do arquivo.");
  };
  const texto = (p) => b.toString("latin1", p, b.indexOf(0, p));
  const nomes = [];
  // Importação comum (diretório 1, 20 bytes por entrada) e adiada (13, 32 bytes).
  for (const [dir, passo, campo] of [[1, 20, 12], [13, 32, 4]]) {
    const rva = b.readUInt32LE(diretorios + dir * 8);
    if (!rva) continue;
    for (let p = lugar(rva); b.readUInt32LE(p + campo) !== 0; p += passo) nomes.push(texto(lugar(b.readUInt32LE(p + campo))));
  }
  return nomes;
}

const nomes = dependencias(readFileSync(process.argv[2]));
const estranhas = nomes.filter((n) => !/^(api|ext)-ms-win-/i.test(n) && !DO_WINDOWS.has(n.toLowerCase()));
console.log(`Peças usadas: ${nomes.length}.`);
if (estranhas.length) {
  console.error(`Não vêm com o Windows: ${estranhas.join(", ")}. Num computador novo, o Órbita não abriria.`);
  process.exit(1);
}
console.log("Todas vêm com o Windows.");
