/** Busca uma imagem de um site pela própria página. Muitos sites não deixam; aí ela continua lá. */
export async function baixarImagemPelaPagina(url: string): Promise<string> {
  if (!/^https:\/\//i.test(url)) throw new Error("só https");
  const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
  const b = await r.blob();
  if (!r.ok || !/^image\/(png|jpeg|webp|gif|avif|bmp)$/i.test(b.type) || b.size > 15 * 1024 * 1024) throw new Error("não é uma imagem que dá para guardar");
  return new Promise((ok, falhar) => {
    const l = new FileReader();
    l.onload = () => ok(String(l.result));
    l.onerror = () => falhar(l.error);
    l.readAsDataURL(b);
  });
}
