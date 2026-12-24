// Limpa o que vem do Word, do Google Docs e da internet antes de entrar no texto.
// Fica o que importa (negrito, itálico, sublinhado, títulos, listas, tabelas, links,
// imagens, alinhamento) e sai a letra, o tamanho, a cor do fundo e o espaço de fora:
// o colado passa a ter a cara do documento em que entrou.

/** Cores que são só "a cor do texto" ou "a cor da folha" no lugar de origem. */
function corNeutra(v: string): boolean {
  const t = v.trim().toLowerCase();
  if (!t || /^(windowtext|initial|inherit|transparent|currentcolor|black|white|auto)$/.test(t)) return true;
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  let c: number[] | null = null;
  if (m) { const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1]; c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(t);
  if (m) c = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (!c) return false;
  // Cinzas, pretos e brancos (e os quase isso): sem cor própria.
  return Math.max(...c) - Math.min(...c) < 26;
}

const NIVEL_WORD = /mso-list:\s*[^;"]*?level(\d)/i;

/** Parágrafos do Word que fingem ser lista viram lista de verdade. */
function listasDoWord(raiz: HTMLElement) {
  const doc = raiz.ownerDocument;
  const itens = Array.from(raiz.querySelectorAll<HTMLElement>("p, h1, h2, h3")).filter((p) => NIVEL_WORD.test(p.getAttribute("style") ?? "") || /MsoListParagraph/i.test(p.className));
  let pilha: HTMLElement[] = [];
  let anterior: Element | null = null;
  for (const p of itens) {
    const nivel = Math.min(6, Number(NIVEL_WORD.exec(p.getAttribute("style") ?? "")?.[1] ?? 1));
    // O marcador vem num trecho "ignorável", ou é o começo do texto ("·  ", "1.  ", "a)  ").
    const marca = Array.from(p.querySelectorAll<HTMLElement>("span")).find((s) => /mso-list:\s*ignore/i.test(s.getAttribute("style") ?? "") || /font-family:\s*["']?(symbol|wingdings|courier new)/i.test(s.getAttribute("style") ?? ""));
    const texto = (marca?.textContent ?? "").replace(/\u00a0/g, " ").trim() || (/^\s*([·•▪§o-]|\d{1,3}[.)]|[a-z][.)])(?=[\s\u00a0]{2,})/i.exec(p.textContent ?? "")?.[1] ?? "");
    if (!marca && !texto) continue;
    const numerada = /^(\d{1,3}|[a-z]{1,2}|[ivx]+)[.)]/i.test(texto);
    if (marca) marca.remove();
    else {
      const anda = doc.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      const t = anda.nextNode() as Text | null;
      if (t) t.data = t.data.replace(/^\s*\S+[\s\u00a0]+/, "");
    }
    const seguido = anterior && anterior === p.previousElementSibling;
    if (!seguido) pilha = [];
    pilha.length = Math.min(pilha.length, nivel);
    while (pilha.length < nivel) {
      const l = doc.createElement(numerada ? "ol" : "ul");
      if (numerada && /^[a-z][.)]/i.test(texto) && !/^[ivx][.)]/i.test(texto)) l.setAttribute("type", "a");
      const pai = pilha[pilha.length - 1];
      if (!pai) p.before(l);
      else (pai.lastElementChild ?? pai.appendChild(doc.createElement("li"))).append(l);
      pilha.push(l);
    }
    const li = doc.createElement("li");
    const np = doc.createElement("p");
    np.append(...Array.from(p.childNodes));
    li.append(np);
    pilha[pilha.length - 1].append(li);
    p.remove();
    anterior = pilha[0];
  }
}

export function limparColado(html: string): string {
  // O que foi copiado do próprio Órbita vem inteiro, com a formatação que tinha.
  if (/data-pm-slice/.test(html)) return html;
  const d = new DOMParser().parseFromString(html.replace(/<!\[if[^\]]*\]>|<!\[endif\]>/gi, "").replace(/<!--[\s\S]*?-->/g, ""), "text/html");
  const corpo = d.body;
  corpo.querySelectorAll("script, style, meta, link, title, xml, iframe, object, form, button, input, select, textarea").forEach((e) => e.remove());
  // Etiquetas próprias do Office (<o:p>): fica o que têm dentro.
  corpo.querySelectorAll("*").forEach((e) => { if (e.tagName.includes(":")) e.replaceWith(...Array.from(e.childNodes)); });
  listasDoWord(corpo);
  // O Google Docs embrulha tudo num <b> que não é negrito.
  corpo.querySelectorAll<HTMLElement>("b[id^='docs-internal-guid'], b[style*='font-weight:normal'], b[style*='font-weight: normal']").forEach((b) => b.replaceWith(...Array.from(b.childNodes)));
  // Imagens que ficaram no computador de quem copiou não têm como abrir aqui.
  corpo.querySelectorAll("img").forEach((i) => { if (!/^(data:image\/|https?:)/i.test(i.getAttribute("src") ?? "")) i.remove(); });
  corpo.querySelectorAll<HTMLElement>("*").forEach((e) => {
    const s = e.style;
    const guarda: string[] = [];
    // Negrito e companhia viram etiqueta de verdade em volta do que está dentro.
    const envolver: string[] = [];
    if (s) {
      const bloco = /^(P|DIV|LI|H[1-6]|TD|TH|TABLE|TR|UL|OL|BLOCKQUOTE)$/.test(e.tagName);
      const titulo = !!e.closest("h1, h2, h3, h4, h5, h6");
      if (!bloco) {
        if ((s.fontWeight === "bold" || Number(s.fontWeight) >= 600) && !titulo && !/^(B|STRONG)$/.test(e.tagName)) envolver.push("strong");
        if (s.fontStyle === "italic" && !/^(I|EM)$/.test(e.tagName)) envolver.push("em");
        const linha = `${s.textDecoration} ${s.textDecorationLine}`;
        if (/underline/.test(linha) && !e.closest("a") && e.tagName !== "U") envolver.push("u");
        else if (/line-through/.test(linha) && e.tagName !== "S") envolver.push("s");
        if (s.verticalAlign === "super" && e.tagName !== "SUP") envolver.push("sup");
        if (s.verticalAlign === "sub" && e.tagName !== "SUB") envolver.push("sub");
        if (s.color && !corNeutra(s.color) && !titulo && !e.closest("a")) guarda.push(`color: ${s.color}`);
      } else if (/^(center|right|justify)$/.test(s.textAlign)) guarda.push(`text-align: ${s.textAlign}`);
    }
    if (envolver.length && e.textContent) {
      const dentro = Array.from(e.childNodes);
      let casca: HTMLElement = e;
      for (const tag of envolver) casca = casca.appendChild(d.createElement(tag));
      casca.append(...dentro);
    }
    for (const a of Array.from(e.attributes)) if (!/^(href|src|alt|colspan|rowspan|type|start|data-type|data-checked)$/.test(a.name)) e.removeAttribute(a.name);
    if (guarda.length) e.setAttribute("style", guarda.join("; "));
  });
  corpo.querySelectorAll("span:not([style]), font").forEach((e) => e.replaceWith(...Array.from(e.childNodes)));
  // Linhas em branco que só serviam de espaço entre os parágrafos.
  corpo.querySelectorAll("p + br, br + p").forEach((e) => { const br = e.tagName === "BR" ? e : e.previousElementSibling; br?.remove(); });
  return corpo.innerHTML;
}
