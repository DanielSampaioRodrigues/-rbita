// Em que aparelho a versão de navegador está aberta, e se já está na tela de início.
export function jaInstalado(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || (globalThis.matchMedia?.("(display-mode: standalone)").matches ?? false);
}

/** iPhone e iPad (o iPadOS se apresenta como Mac, mas tem toque). */
export function ehIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
