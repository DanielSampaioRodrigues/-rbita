import { gravarArquivoTema, lerArquivoTema, TEMAS, type Fundo, type Tema } from "@orbita/temas";

// Preferências visuais. Ficam fora do cofre criptografado de propósito:
// a tela de senha precisa abrir já com a fonte e o contraste da pessoa.

export const FONTES = {
  atkinson: { nome: "Atkinson Hyperlegible", css: '"Atkinson Hyperlegible Next Variable", "Segoe UI", sans-serif' },
  lexend: { nome: "Lexend", css: '"Lexend Variable", "Segoe UI", sans-serif' },
  opendyslexic: { nome: "OpenDyslexic", css: '"OpenDyslexic", "Segoe UI", sans-serif' },
  // Fontes extras (arquivos em fontes/extras.css; descrições na página Aparência).
  andika: { nome: "Andika", css: '"Andika", "Segoe UI", sans-serif' },
  comicNeue: { nome: "Comic Neue", css: '"Comic Neue", "Comic Sans MS", sans-serif' },
  nunito: { nome: "Nunito", css: '"Nunito Variable", "Segoe UI", sans-serif' },
  inter: { nome: "Inter", css: '"Inter Variable", "Segoe UI", sans-serif' },
  literata: { nome: "Literata", css: '"Literata Variable", Georgia, serif' },
  jetbrainsMono: { nome: "JetBrains Mono", css: '"JetBrains Mono Variable", Consolas, monospace' },
} as const;

/** Tamanho da letra base, em pixels, para cada um dos 5 níveis. */
export const TAMANHOS = [15, 16.5, 18, 20, 22.5] as const;

export const DENSIDADES = { espacosa: 1.25, confortavel: 1, compacta: 0.8 } as const;

export const ESPACO_LETRAS = { normal: "0em", maior: "0.03em", muitoMaior: "0.07em" } as const;

export const ESPACO_LINHAS = { normal: 1.5, maior: 1.7, muitoMaior: 1.9 } as const;

export type Fonte = keyof typeof FONTES;
export type Densidade = keyof typeof DENSIDADES;
export type EspacoLetras = keyof typeof ESPACO_LETRAS;
export type EspacoLinhas = keyof typeof ESPACO_LINHAS;
export type ModoCor = "sistema" | "claro" | "escuro";

export interface Preferencias {
  fonte: Fonte;
  /** Índice em TAMANHOS, de 0 a 4. */
  tamanho: number;
  densidade: Densidade;
  espacoLetras: EspacoLetras;
  espacoLinhas: EspacoLinhas;
  modoCor: ModoCor;
  baixoEstimulo: boolean;
  avisos: { ligado: boolean; minutos: number; notificacao: boolean };
  /** Modo baixa energia: o app mostra só o essencial. */
  baixaEnergia: boolean;
  /** Bloquear sozinho depois de tantos minutos sem uso (0 = nunca). */
  bloqueioAuto: number;
  /** Ao abrir, consultar se há versão nova (só avisa; nada é baixado sem a pessoa mandar). */
  procurarAtualizacao: boolean;
  /** Id de um tema pronto. */
  tema: string;
  /** null = o fundo sugerido pelo tema. */
  fundo: Fundo | null;
  /** Última imagem de fundo enviada (data URI), guardada para a pessoa voltar nela mesmo depois de escolher outro fundo. "" = nenhuma. */
  imagemFundo: string;
  /** Quanto o fundo aparece por trás dos painéis: 0 = automático (mais legível), 100 = o máximo que ainda passa no mínimo de leitura. */
  fundoVisivel: number;
  /** Trava de contraste liberada pela própria pessoa (o fundo pode aparecer inteiro e as cores ficam como ela quiser). */
  semTrava: boolean;
  /** Fundo com as cores originais: sem véu por cima, sem desfoque e sem escurecimento (só com a trava liberada). */
  fundoNatural: boolean;
  /** Caixas (cartões e barra lateral) de opacas (0) a vidro transparente (100). */
  vidro: number;
  /** Com a trava liberada: sombra da cor do fundo em volta das letras, para ler por cima do fundo. */
  contornoLetras: boolean;
  /** Temas criados no editor ou importados. */
  temasProprios: Tema[];
  /** Tela inicial montável: ordem dos blocos, escondidos e largos. */
  inicio: { ordem: string[]; ocultos: string[]; largos: string[] };
  /** Ordem dos espaços e os escondidos (que continuam abertos por atalho). */
  menu: { ordem: SecaoMenu[]; ocultos: SecaoMenu[] };
  /** Os espaços que a pessoa pôs na barra de planetas, na ordem. "Hoje" vem sempre antes e "Mais" depois. */
  barra: SecaoMenu[];
  /** Versão do desenho do app que estas preferências já conhecem (2 = o céu de dia e de noite, 0.56.0). */
  visual: number;
  /** Como o tempo do Foco aparece: disco, relógio de ponteiro, ampulheta ou barra. */
  estiloFoco: EstiloFoco;
  /** Lembrete "como está o corpo?" (água, comida, banheiro, pausa): de quantos em quantos minutos. 0 = desligado. */
  lembreteCorpo: LembreteCorpo;
  /** A tela de entrada em forma de sistema solar (em 3D). */
  orbita: PrefsOrbita;
  /** O cofre foi criado sem a pessoa guardar a recuperação: o Órbita oferece depois, com calma. */
  recuperacaoPendente: boolean;
  /** Mostrar o parágrafo de explicação no alto das telas (desligado: telas mais limpas). */
  explicacoes: boolean;
}

export const LEMBRETES_CORPO = [0, 60, 120, 180] as const;
export type LembreteCorpo = (typeof LEMBRETES_CORPO)[number];

export const ESTILOS_FOCO = ["anel", "circulo", "analogico", "ampulheta", "barra"] as const;
export type EstiloFoco = (typeof ESTILOS_FOCO)[number];

/** `inicio`: abrir no céu (ou na lista de sempre). `velocidade`: 0 rápido, 1 lento, 2 parado. `reduzido`: menos efeitos. `perguntou`: já ofereceu reduzir neste aparelho. `dicaVista`: a pessoa já dispensou a linha que conta, no baixo estímulo, que o céu existe. */
export interface PrefsOrbita { inicio: boolean; velocidade: 0 | 1 | 2; reduzido: boolean; perguntou: boolean; dicaVista: boolean }
export const ORBITA_PADRAO: PrefsOrbita = { inicio: true, velocidade: 0, reduzido: false, perguntou: false, dicaVista: false };
export function validarOrbita(b: unknown): PrefsOrbita {
  const o = (typeof b === "object" && b !== null ? b : {}) as Record<string, unknown>;
  return { inicio: o.inicio !== false, velocidade: o.velocidade === 1 || o.velocidade === 2 ? o.velocidade : 0, reduzido: o.reduzido === true, perguntou: o.perguntou === true, dicaVista: o.dicaVista === true };
}

export const BLOCOS_INICIO = ["capturar", "energia", "hoje", "continuar", "ideias", "novidades", "organizacao", "rotinas", "foco", "dinheiro", "saude", "cuidado", "estudos", "hobbies", "leitura", "caderno"] as const;
/** Atalhos para os outros módulos: começam escondidos, para o Início não mudar sem a pessoa pedir. */
export const BLOCOS_ATALHO = ["organizacao", "rotinas", "foco", "dinheiro", "saude", "cuidado", "estudos", "hobbies", "leitura", "caderno"] as const;

/** Seções do menu lateral, na ordem de fábrica. Seção nova de versão futura entra aqui (e no fim do menu de quem já arrumou). */
export const SECOES_MENU = ["inicio", "organizacao", "ideias", "projetos", "agenda", "rotinas", "foco", "energia", "dinheiro", "saude", "cuidado", "estudos", "hobbies", "leitura", "caderno", "aparencia", "ajustes"] as const;
export type SecaoMenu = (typeof SECOES_MENU)[number];
/** Espaços que passaram a morar dentro de outro (decisão de Dan, 18/11/2026): Energia e Cuidado são abas da Saúde. Somem do menu e do céu; os atalhos antigos levam à aba certa. */
export const SECOES_JUNTAS: Partial<Record<SecaoMenu, SecaoMenu>> = { energia: "saude", cuidado: "saude" };
/** O que vem marcado na primeira vez, em "O que você quer usar?". */
export const SECOES_SUGERIDAS: readonly SecaoMenu[] = ["agenda", "rotinas", "foco", "ideias", "projetos", "saude", "estudos", "caderno"];
/** Ficam sempre no menu (podem mudar de lugar, não podem ser escondidas). Aparência é a saída rápida do baixo estímulo. */
export const SECOES_TRAVADAS: readonly SecaoMenu[] = ["inicio", "aparencia", "ajustes"];

export const PADRAO: Preferencias = {
  fonte: "atkinson",
  tamanho: 2,
  densidade: "confortavel",
  espacoLetras: "normal",
  espacoLinhas: "normal",
  modoCor: "sistema",
  baixoEstimulo: false,
  avisos: { ligado: true, minutos: 10, notificacao: true },
  baixaEnergia: false,
  bloqueioAuto: 0,
  procurarAtualizacao: true,
  tema: "ceu",
  fundo: null,
  imagemFundo: "",
  fundoVisivel: 0,
  semTrava: false,
  fundoNatural: false,
  vidro: 0,
  contornoLetras: true,
  temasProprios: [],
  inicio: { ordem: [...BLOCOS_INICIO], ocultos: [...BLOCOS_ATALHO], largos: ["energia", "hoje", "continuar", "novidades"] },
  menu: { ordem: [...SECOES_MENU], ocultos: [] },
  barra: ["caderno", "agenda", "projetos"],
  visual: 2,
  estiloFoco: "anel",
  lembreteCorpo: 0,
  orbita: { ...ORBITA_PADRAO },
  recuperacaoPendente: false,
  explicacoes: false,
};

export const ANTECEDENCIAS = [5, 10, 15, 30] as const;
/** Opções de bloqueio automático, em minutos (0 = nunca). 1440 = 1 dia, 10080 = 7 dias. */
export const BLOQUEIOS = [0, 5, 15, 30, 60, 120, 240, 480, 1440, 4320, 10080] as const;

/** A partir de quanto tempo (1 dia) o Órbita mostra o aviso de que fica aberto por dias. */
export const BLOQUEIO_LONGO = 1440;

/** Limite de projetos ativos: mínimo, máximo e padrão. */
export const LIMITE_MIN = 1;
export const LIMITE_MAX = 50;
export const LIMITE_PADRAO = 6;

const CHAVE = "orbita.preferencias.v1";

const dentro = <T extends string>(valor: unknown, opcoes: Record<T, unknown> | readonly T[]): valor is T =>
  typeof valor === "string" && (Array.isArray(opcoes) ? opcoes.includes(valor as T) : valor in opcoes);

/** Aceita só valores conhecidos; o que vier estranho volta ao padrão. */
export function validar(bruto: unknown): Preferencias {
  const p = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const temasProprios = validarTemasProprios(p.temasProprios);
  const tamanho = Number.isInteger(p.tamanho) && (p.tamanho as number) >= 0 && (p.tamanho as number) < TAMANHOS.length;
  return {
    fonte: dentro(p.fonte, FONTES) ? p.fonte : PADRAO.fonte,
    tamanho: tamanho ? (p.tamanho as number) : PADRAO.tamanho,
    densidade: dentro(p.densidade, DENSIDADES) ? p.densidade : PADRAO.densidade,
    espacoLetras: dentro(p.espacoLetras, ESPACO_LETRAS) ? p.espacoLetras : PADRAO.espacoLetras,
    espacoLinhas: dentro(p.espacoLinhas, ESPACO_LINHAS) ? p.espacoLinhas : PADRAO.espacoLinhas,
    modoCor: dentro(p.modoCor, ["sistema", "claro", "escuro"] as const) ? p.modoCor : PADRAO.modoCor,
    baixoEstimulo: typeof p.baixoEstimulo === "boolean" ? p.baixoEstimulo : PADRAO.baixoEstimulo,
    avisos: validarAvisos(p.avisos),
    baixaEnergia: typeof p.baixaEnergia === "boolean" ? p.baixaEnergia : PADRAO.baixaEnergia,
    procurarAtualizacao: typeof p.procurarAtualizacao === "boolean" ? p.procurarAtualizacao : PADRAO.procurarAtualizacao,
    bloqueioAuto: BLOQUEIOS.includes(p.bloqueioAuto as (typeof BLOQUEIOS)[number]) ? (p.bloqueioAuto as number) : PADRAO.bloqueioAuto,
    temasProprios,
    // Quem estava no tema de fábrica antigo (Papel) passa, uma vez, para o Céu, que é o desenho novo.
    // Quem escolheu outro tema fica com ele.
    tema: p.visual !== 2 && p.tema === "papel" ? PADRAO.tema : [...TEMAS, ...temasProprios].some((t) => t.id === p.tema) ? (p.tema as string) : PADRAO.tema,
    fundo: validarFundo(p.fundo),
    imagemFundo: typeof p.imagemFundo === "string" ? p.imagemFundo : PADRAO.imagemFundo,
    semTrava: p.semTrava === true,
    fundoNatural: p.fundoNatural === true,
    contornoLetras: p.contornoLetras !== false,
    vidro: typeof p.vidro === "number" && p.vidro >= 0 && p.vidro <= 100 ? Math.round(p.vidro) : PADRAO.vidro,
    fundoVisivel: typeof p.fundoVisivel === "number" && p.fundoVisivel >= 0 && p.fundoVisivel <= 100 ? Math.round(p.fundoVisivel) : PADRAO.fundoVisivel,
    inicio: validarInicio(p.inicio),
    menu: validarMenu(p.menu),
    barra: validarBarra(p.barra, validarMenu(p.menu)),
    visual: 2,
    // O anel é o jeito novo de fábrica: quem estava no disco de fábrica passa para ele, uma vez.
    estiloFoco: p.visual !== 2 && p.estiloFoco === "circulo" ? PADRAO.estiloFoco : dentro(p.estiloFoco, ESTILOS_FOCO) ? p.estiloFoco : PADRAO.estiloFoco,
    lembreteCorpo: LEMBRETES_CORPO.includes(p.lembreteCorpo as LembreteCorpo) ? (p.lembreteCorpo as LembreteCorpo) : PADRAO.lembreteCorpo,
    orbita: validarOrbita(p.orbita),
    recuperacaoPendente: p.recuperacaoPendente === true,
    explicacoes: p.explicacoes === true,
  };
}

export function carregar(armazenamento: Storage = localStorage): Preferencias {
  try {
    const texto = armazenamento.getItem(CHAVE);
    return texto ? validar(JSON.parse(texto)) : PADRAO;
  } catch {
    return PADRAO;
  }
}

/** Grava as preferências. Devolve false se o navegador recusou (sem espaço ou sem acesso). */
export function salvar(prefs: Preferencias, armazenamento: Storage = localStorage): boolean {
  try {
    armazenamento.setItem(CHAVE, JSON.stringify(prefs));
    return true;
  } catch {
    // Sem espaço ou sem acesso: o app segue funcionando com o que está na tela.
    return false;
  }
}

function validarAvisos(bruto: unknown): Preferencias["avisos"] {
  const a = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  return {
    ligado: typeof a.ligado === "boolean" ? a.ligado : PADRAO.avisos.ligado,
    minutos: ANTECEDENCIAS.includes(a.minutos as never) ? (a.minutos as number) : PADRAO.avisos.minutos,
    notificacao: typeof a.notificacao === "boolean" ? a.notificacao : PADRAO.avisos.notificacao,
  };
}

/** Confere a forma do fundo salvo; qualquer coisa estranha volta ao fundo do tema. */
function validarFundo(bruto: unknown): Fundo | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const f = bruto as Record<string, unknown>;
  const num = (v: unknown, padrao: number) => (typeof v === "number" && Number.isFinite(v) ? v : padrao);
  switch (f.tipo) {
    case "cor":
      return { tipo: "cor" };
    case "gradiente":
    case "padrao":
      return typeof f.nome === "string" ? { tipo: f.tipo, nome: f.nome } : null;
    case "imagem":
      // "orbita-imagem:…": referência à imagem guardada à parte, no IndexedDB (ver imagensFundo.ts).
      return typeof f.dados === "string" && (f.dados.startsWith("data:image/") || f.dados.startsWith("orbita-imagem:"))
        ? { tipo: "imagem", dados: f.dados, desfoque: num(f.desfoque, 0), escurecimento: num(f.escurecimento, 0) }
        : null;
    case "svg":
      // O conteúdo já foi limpo ao importar; só confere o tipo.
      return typeof f.conteudo === "string" && f.conteudo.startsWith("<svg")
        ? { tipo: "svg", conteudo: f.conteudo, repetir: f.repetir !== false, animar: f.animar === true }
        : null;
    default:
      return null;
  }
}

/**
 * Temas próprios passam pela mesma conferência de um arquivo importado (cores, SVG). O contraste
 * não é corrigido aqui, para não mudar o tema guardado: a trava age na hora de mostrar (aparencia.ts).
 */
function validarTemasProprios(bruto: unknown): Tema[] {
  if (!Array.isArray(bruto)) return [];
  const temas: Tema[] = [];
  for (const t of bruto.slice(0, 30)) {
    try {
      const lido = lerArquivoTema(gravarArquivoTema(t as Tema), { corrigir: false }).tema;
      if (typeof (t as Tema).id === "string" && (t as Tema).id.startsWith("proprio-")) temas.push({ ...lido, id: (t as Tema).id });
    } catch {
      // Tema estragado fica de fora.
    }
  }
  return temas;
}

function validarInicio(bruto: unknown): Preferencias["inicio"] {
  const b = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => (BLOCOS_INICIO as readonly string[]).includes(x as string)) : []);
  const ordem = [...new Set(lista(b.ordem))];
  const ocultos = [...new Set(lista(b.ocultos))];
  // Blocos novos (de versões futuras) entram no fim. Os atalhos de módulo que a
  // pessoa ainda não conhecia entram escondidos: nada muda na tela sem aviso.
  for (const bloco of BLOCOS_INICIO) {
    if (ordem.includes(bloco)) continue;
    ordem.push(bloco);
    if ((BLOCOS_ATALHO as readonly string[]).includes(bloco) && !ocultos.includes(bloco)) ocultos.push(bloco);
  }
  return { ordem, ocultos, largos: Array.isArray(b.largos) ? lista(b.largos) : [...PADRAO.inicio.largos] };
}

function validarMenu(bruto: unknown): Preferencias["menu"] {
  const b = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is SecaoMenu => (SECOES_MENU as readonly unknown[]).includes(x)) : []);
  const ordem = [...new Set(lista(b.ordem))];
  // Seções novas (de versões futuras) entram no fim, à mostra.
  for (const s of SECOES_MENU) if (!ordem.includes(s)) ordem.push(s);
  // As travadas nunca ficam escondidas, nem se o arquivo disser o contrário.
  const ocultos = [...new Set(lista(b.ocultos))].filter((s) => !SECOES_TRAVADAS.includes(s));
  return { ordem, ocultos };
}

/** Quantos espaços cabem na barra, além de "Hoje" e "Mais". */
export const MAXIMO_BARRA = 6;
/** Ficam fora da barra: "Hoje" já é o primeiro lugar, e Aparência e Ajustes moram em "Mais". */
export const FORA_DA_BARRA: readonly SecaoMenu[] = ["inicio", "aparencia", "ajustes"];
/** Pode ir para a barra? */
export const podeIrNaBarra = (s: SecaoMenu): boolean => !FORA_DA_BARRA.includes(s) && !SECOES_JUNTAS[s];

function validarBarra(bruto: unknown, menu: Preferencias["menu"]): SecaoMenu[] {
  // Quem vem de uma versão sem barra recebe os três primeiros espaços que não escondeu.
  if (!Array.isArray(bruto)) return barraSugerida(SECOES_MENU.filter((s) => !menu.ocultos.includes(s)));
  const validos = bruto.filter((x): x is SecaoMenu => (SECOES_MENU as readonly unknown[]).includes(x) && podeIrNaBarra(x as SecaoMenu));
  return [...new Set(validos)].slice(0, MAXIMO_BARRA);
}

/** A barra de quem acabou de escolher os espaços: os três primeiros entre os mais usados no dia a dia. */
export function barraSugerida(visiveis: readonly SecaoMenu[]): SecaoMenu[] {
  const preferencia: SecaoMenu[] = ["caderno", "agenda", "projetos", "ideias", "rotinas", "estudos", "foco", "saude", "leitura", "dinheiro", "organizacao", "hobbies"];
  return preferencia.filter((s) => visiveis.includes(s) && podeIrNaBarra(s)).slice(0, 3);
}

/** Tema em uso: um pronto ou um próprio. */
export function temaDasPreferencias(p: Preferencias): Tema {
  return p.temasProprios.find((t) => t.id === p.tema) ?? TEMAS.find((t) => t.id === p.tema) ?? TEMAS[0];
}
