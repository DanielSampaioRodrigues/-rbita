// O recado que a pessoa manda quando conta um problema, e para onde ele vai.
const PAGINA = "https://github.com/DanielSampaioRodrigues/orbita-versoes/issues/new";
/** Endereços muito longos não abrem em alguns navegadores. */
const MAXIMO = 6000;

export function montarRecado(texto: string, detalhes: string | null): string {
  return detalhes ? `${texto.trim()}\n\n---\n${detalhes}` : texto.trim();
}

/** A página de recados já preenchida. Nada é mandado até a pessoa apertar o botão de enviar de lá. */
export function enderecoDoRecado(texto: string, tudo: string): string {
  const titulo = texto.trim().split("\n")[0].slice(0, 70);
  let corpo = tudo;
  const montar = () => `${PAGINA}?title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(corpo)}`;
  while (montar().length > MAXIMO) corpo = corpo.slice(0, Math.floor(corpo.length * 0.9));
  return montar();
}
