# O que falta implementar

24/12/2026 · versão 0.62.0 (publicada). A lista foi **conferida no código** em 12/11/2026 (0.51.1) e atualizada a cada versão desde então (não só nas anotações): cada item abaixo foi procurado nos arquivos do app. A lista anterior (25/10, versão 0.29.2) tinha ficado desatualizada e levou a erro: dizia que faltavam coisas que já existiam. Ao terminar um item, riscar aqui no mesmo commit.

O histórico do que já foi feito está na especificação (`docs/especificacao.md`) e nas notas de cada versão (`apps/desktop/notas-da-versao.md`).

## 1. Caderno e documento

- [x] ~~**Quadro infinito**~~ (12/11/2026): tela grande com as mesmas ferramentas, abre no meio, cresce para a direita e para baixo, zoom de 15% a 400%.
- [x] ~~Quadro infinito, segunda parte~~ (12/11/2026): enviar como PDF ou imagem, crescer para todos os lados, IA e biblioteca no meio da vista. Falta só a IA "com liberdade total" dentro do quadro.
- [x] ~~**Importar PDF para anotar no caderno**~~ (12/11/2026): PDF e imagens viram páginas com o arquivo de fundo.
- [x] ~~**Arrastar para reordenar as páginas**~~ (12/11/2026) na visão das páginas e no painel lateral (mouse, caneta, dedo e teclado).
- [x] ~~**Sumário automático**~~ (12/11/2026) no documento de texto.
- [x] ~~**Ensinar a minha letra** ao corretor da escrita à mão~~ (12/11/2026): escrever o alfabeto uma vez; a palavra corrigida sai na letra da pessoa. Também "Minhas palavras": lista de palavras certas que vai à IA e nunca é marcada.
- [x] ~~**PDF digitalizado nas Fontes** lido pela IA página por página~~ (12/11/2026).
- [x] ~~**IA preencher os campos da referência** a partir de um texto colado~~ (12/11/2026).
- [x] ~~**Caderno remodelado**~~ (24/12/2026): folha na tela inteira, ferramentas na margem, estante nova, quadro e documento no mesmo desenho; ABNT e APA com um botão; foto da lousa; gravação ligada à escrita; fita de estudo; adesivos próprios; procura; apagados; ligações.
- [ ] Seletor do Google Drive dentro do Órbita (Google Picker); hoje abre pelo seletor de arquivos do sistema.

## 2. Estudos

- [x] ~~**Classroom ligado à Vida acadêmica**~~ (12/11/2026): "Pôr nos Estudos" leva a tarefa para a matéria da turma.
- [x] ~~**Prova e entrega viram compromisso na Agenda**~~ (12/11/2026).
- [x] ~~**"Comece na terça se entrega na sexta"**~~ (12/11/2026): "Começar quantos dias antes".
- [x] ~~**"Estudar agora"** abre o Foco com a matéria~~ (12/11/2026).
- [x] ~~**Matéria como assunto**: cadernos e leituras ligados à matéria~~ (12/11/2026).
- [ ] Matéria como assunto, segunda parte: grifos e páginas soltas marcados com a matéria.

## 3. Leitura

Já existem: estante em prateleiras, leitor de EPUB e PDF com fontes e cores, sumário, marcadores, notas, grifo no EPUB, caneta no PDF.
- [x] ~~**Régua de leitura**, **leitura em voz alta** e **busca no livro**~~ (12/11/2026).
- [x] ~~**Grifo de texto no PDF**~~ (12/11/2026), nos PDFs com texto.
- [x] ~~**Fichamento** (citação, resumo, comentário, paráfrase) em ABNT, com exportação~~ (12/11/2026).

## 4. Outros módulos

- [x] ~~**Dinheiro**: importar o extrato do banco (OFX ou CSV); avisar conta a vencer~~ (12/11/2026).
- [x] ~~**Minha organização**: ligar cartão com prazo à Agenda; enviar um quadro (como texto)~~ (12/11/2026).
- [ ] **Quadro compartilhado para editar a duas pessoas** (depende da sincronização com conta, Onda 3).
- [x] ~~**Modo baixa energia**: mostrar o remédio a partir da medicação cadastrada na Saúde~~ (12/11/2026).
- [ ] **Contas para a recuperação**: Dropbox e Nextcloud/WebDAV. Avaliado em 12/11/2026 (`docs/decisoes/0014-dropbox-webdav.md`): recomendo Dropbox (vale também no iPad) e WebDAV só no Windows, como opção avançada. **Esperando Dan decidir.**

## 5. Depende de Dan (não é código)

- [ ] **Parte 5 de `docs/configurar-contas.md`**: ligar a Google Classroom API e acrescentar as 3 permissões. Sem isso, "Ligar a conta Google" em Contas conectadas não funciona.
- [ ] **Conta Microsoft (OneDrive)**: o código e o workflow estão prontos (`ORBITA_MICROSOFT_CLIENT_ID`); falta registrar o app na Microsoft (Parte 3).
- [ ] **Testes no Windows e no iPad** da 0.51.x: IA mexendo no caderno com chave de verdade e o desfazer; Fontes com PDF grande; DOI/ISBN no Windows; Zotero do computador; Classroom; Espaço segurado para a mão; caneta do Windows virada para apagar; menu flutuante.
- [ ] **Testes da 0.56.0 (desenho leve, publicada em 17/12/2026)**, no iPad e no Windows. Só foi testado em simulação, com mouse:
  - Os dados de antes continuam todos lá (cadernos, projetos, agenda)? O tema passou para o Céu?
  - Hoje: o anel mostra os compromissos de verdade? O sol está na hora certa? Tocar numa linha abre a Agenda?
  - Barra: embaixo no iPad em pé e no celular, do lado com o iPad deitado. "Pôr na barra" e "Na barra" em Mais.
  - Anotar no alto: guarda em Ideias? O teclado do iPad cobre alguma coisa?
  - Caderno aberto claro de dia: dá para ler os botões? A caneta continua igual?
  - Noite (tema escuro) e baixo estímulo: alguma tela ficou com letra apagada?
- [ ] **Testes da 0.58.0 (cara nova, Compras, Pets, exames, ciclo e Lazer; 24/12/2026)**, no iPad e no Windows. Só foi testado em simulação (claro, escuro, celular e baixo estímulo), com mouse:
  - Tudo o que você tinha continua lá: cadernos, projetos, agenda, Saúde (Energia e Consultas) e os interesses, agora em Lazer?
  - A roda do Hoje: o tempo chama mais atenção que a energia? A faixa da energia combina com o seu dia?
  - Campo do alto: "dentista amanhã 15h", "comprar leite, pão", "dormi mal". Ele acerta o lugar? O teclado do iPad cobre as opções?
  - Exame com foto do resultado; "Levar para a consulta" em PDF, no iPad e no Windows.
  - Cartão do pet em PDF, com foto tirada pelo iPad.
- [ ] **Antes de lançar**: o teste curto de `docs/lancamento.md`, parte 2 (cerca de meia hora, no Windows e no iPad). Ele junta o que mais importa das listas abaixo; as listas ficam para quem quiser conferir tudo.
- [ ] **Testes da 0.62.0 (lista "Para fazer" no Hoje; 24/12/2026)**. Aqui passou em simulação, no banco de verdade do navegador, com mouse, dedo e teclado simulados, e na virada do dia:
  - No iPad: escrever três coisas seguidas com o teclado na tela. A linha de escrever continua à vista?
  - Segurar e arrastar com o dedo muda a ordem sem brigar com a rolagem?
  - No dia seguinte: o que não deu continua lá, e "Trazer de novo" tem o que foi feito?
- [ ] **Testes da 0.61.0 (Windows consertado, fotos no texto, primeiros passos; publicada em 24/12/2026)**. Aqui passou em simulação, no banco de verdade do navegador e num Windows de verdade do GitHub:
  - No Windows: PDF de um documento sai com o texto? "Contar um problema" e um link do caderno abrem no navegador? A janela cabe na tela?
  - No iPad: colar uma foto dentro de um documento; copiar um trecho de site com imagem e colar.
- [ ] **Testes da 0.60.0 (dados mais seguros, Ajuda, páginas públicas; 24/12/2026)**, no iPad e no Windows. Aqui passou em simulação, no banco de verdade do navegador e no motor do Safari:
  - Os dados da 0.59.0 estão todos lá depois de atualizar?
  - Escrever e sair logo em seguida, no iPad: o fim do texto e do traço ficou?
  - Página de início: "Baixar para Windows" baixa o instalador; "Abrir no navegador" abre o Órbita.
  - "Apagar tudo deste aparelho": só num aparelho de teste.
- [ ] **Testes da 0.59.0 (caderno refeito, 24/12/2026)**, no iPad e no Windows. Aqui foi testado em simulação, com o banco de verdade no navegador e no motor do Safari, sempre com mouse e teclado; cadernos feitos na 0.58.0 abriram inteiros:
  - Os cadernos, quadros e documentos de antes estão todos lá, com capa, traços e texto?
  - Apple Pencil: a margem atrapalha a mão? Tocar duas vezes na ferramenta abre o balão certo?
  - Digitar um texto longo com o teclado do iPad na tela: o cursor fica à vista? O corretor do iPad atrapalha?
  - Gravar a aula no iPad e no Windows; no Windows, passar para texto com a voz do Ditado (nunca rodou com voz de verdade).
  - Foto da lousa e IA no documento com a chave de verdade (só rodaram com IA simulada).
  - Formatar um trabalho seu em ABNT e abrir o Word.
  - "Procurar regras novas" da ABNT, já com o arquivo no ar.
- [ ] **Ficou de fora da 0.59.0:** a janela de captura (microfone e atalho) ainda guarda só em Ideias e, no iPad, não tem microfone (a versão de navegador não tem ditado próprio); a letra à mão só entra na procura depois de virar texto; PDFs trazidos antes da 0.59.0 não entram na procura.
- [x] **`scripts/teste-web.cjs` refeito com as telas de hoje** (24/12/2026): dia a dia, todas as telas, PIN e cópias, e a passagem da versão anterior. `teste-sync.cjs` e `teste-web-ia.cjs` também voltaram a rodar.
- [ ] **Testes da 0.57.0 (desenho leve em todas as telas, 17/12/2026)**, no iPad e no Windows. Só foi testado em simulação (claro, escuro, celular e baixo estímulo), com mouse: olhar cada espaço com os dados de verdade; arrastar (tarefas no quadro, cartões da Organização, capas entre prateleiras) com dedo e caneta; os gráficos de Dinheiro > Entender; o quadro de um hobby.
- [ ] **Desenho leve, o que ficou de fora da 0.57.0:** arrastar para ordenar a barra; leitor de livro e conversa com a IA não foram revistos.
- [ ] **Testes da 0.55.0 (publicada em 24/11/2026)**, no iPad e no Windows:
  - Caderno aberto: a folha ocupa a tela? A barra de cima, a pílula de opções e o contador atrapalham a escrita em algum canto?
  - Caneta de verdade (Apple Pencil): rabiscar apaga? Apaga sem querer com letra cursiva ou hachura? (Só foi testado com mouse simulado.)
  - Botão único de escrita: trocar entre caneta, lápis, pincel e marca-texto pela pílula.
  - Abas: abrir três cadernos, trocar, fechar. Apresentar: no iPad (sem tela cheia no navegador) e no Windows (tela cheia).
  - Caderno antigo com "cor da barra" escolhida: a faixa de cima acompanha a cor e os ícones se leem?
  - Computador com a tela deitada: a página inteira deixa muita mesa vazia dos lados; decidir se o começo ali também deve ser "largura toda".
- [ ] **Caderno, o que ficou de fora da 0.55.0:** a capa de cor lisa não mudou.
- [ ] **Testes da 0.54.0 (publicada em 18/11/2026)**, no iPad e no Windows:
  - Primeira vez (num navegador limpo ou aparelho novo): duas telas, "Escolher tudo", abre sem PIN.
  - Saúde com as abas Energia e Profissionais (os dados antigos de Energia e Cuidado estão lá).
  - Ctrl + K: achar um caderno pelo nome; escrever algo e guardar como ideia.
- [ ] **Testes da 0.53.0 (publicada em 17/11/2026)**, no iPad e no Windows:
  - Página de texto que passa da folha: "Continuar numa página nova" leva o resto (inclusive o texto antigo da IA que ficou cortado).
  - Colar no caderno: foto e texto do iPhone, imagem sem fundo (continua sem fundo), PDF, texto do Word ou do navegador (com títulos e listas). No iPad, o botão Colar mostra o balão do sistema.
  - Copiar uma seleção do caderno e colar no Notes ou no Keynote: vem a imagem sem fundo.
  - Segurar o dedo na folha (com a seta ou com "só a caneta desenha") abre Colar.
  - Seta e laço: nenhuma janela abre ao escolher; a barrinha aparece inteira.
  - Imagem: Cortar, Tirar o fundo (foto de folha branca e de quadro branco), Girar, Espelhar, Trocar; Ctrl+Z volta.
  - Painel da IA: conversa, fontes marcadas, trocar o modelo (e conferir em Ajustes > IA > Caderno).
- [ ] **Testes da 0.52.0 (publicada em 12/11/2026)**, que aqui só deu para simular:
  - **Com a chave de IA de verdade**: "Preencher com a IA" na referência; "Ler as páginas com a IA" num PDF digitalizado nas Fontes; corretor com "Minhas palavras".
  - **Extrato do seu banco** (OFX ou CSV): conferir se as colunas e os sinais vêm certos.
  - **No iPad**: escolher texto no PDF com o dedo para grifar; quadro infinito com pinça, dois dedos e a caneta; "Ensinar a minha letra" com o Apple Pencil e a troca da palavra no corretor.
  - **No Word**: abrir o fichamento exportado (citação longa com recuo de 4 cm).
  - **Estudos**: trabalho na Agenda e "Comece em"; "Virar projeto"; matéria com caderno e livro ligados.
- [ ] **Teste com leitor de tela** (NVDA) com quem usa no dia a dia.
- [ ] **Portão da Onda 1**: usar no dia a dia por algumas semanas e aprovar (`docs/revisao-onda-1.md`).

## 6. Lançamento (Onda 4)

- [ ] **Tirar o aviso "O Windows protegeu o computador"** (regras lidas em 24/12/2026). Assinar não basta no começo: o aviso continua até o arquivo ou o certificado ganhar reputação. Caminhos:
  - **Loja da Microsoft (recomendado):** o pacote, os textos, as fotos e o passo a passo estão prontos (24/12/2026, `docs/lancamento.md`). Falta o cadastro de pessoa física de Dan (gratuito, documento e selfie; confirmar o Brasil na primeira tela) e reservar o nome. O lançamento precisa ser a versão 1.0.0. A caixa "testado para acessibilidade" só pode ser marcada depois de conferir com o Narrador, a Lupa, o teclado na tela e o alto contraste do Windows.
  - **SignPath Foundation:** assinatura gratuita para código aberto, para quem baixa pela página. Não aceita licença comercial dupla.
- [ ] **Apple:** a isenção da taxa (US$ 99 por ano) é só para organização sem fins lucrativos, instituição de ensino ou governo; pessoa física e empresa de uma pessoa não entram, e código aberto não conta. A versão própria para iPad ainda não existe (Onda 3); até lá, vale a do navegador.
- [ ] Análise do Google para os escopos do Classroom (sem ela, até 100 pessoas) e logo na tela do Google. Desde a 0.60.0 isso só pesa para quem liga o Classroom: o Drive e a sincronização não dependem da análise.
- [ ] Versões Mac, Android e iOS do mesmo código (Onda 3); hoje o iPad usa a versão de navegador.
- [x] ~~Página do projeto, política de privacidade e como instalar~~ (24/12/2026): em `site/`, aprovadas por Dan e publicadas com a 0.60.0.
- [x] ~~Decidir sobre código aberto~~: GPL-3.0 com atribuição de autoria.
- [x] ~~Apagar tudo do aparelho, inclusive para quem perdeu o PIN e as palavras~~ (24/12/2026).
- [ ] **Endereço definitivo antes de divulgar.** No navegador, os dados ficam presos ao endereço: mudar depois obriga cada pessoa a levar os dados por cópia ou sincronização. Dan decide quando voltar de viagem. Precisa dele: criar um registro no painel do domínio `arcano3.com.br` e liberar o endereço novo no cadastro do Google. Cuidado: o GitHub passa a desviar o endereço antigo para o novo, então **antes da troca** quem já usa (hoje, só ele) faz uma cópia dos dados ou liga a sincronização. O resto (páginas, app, avisos) é com o Claude.
- [ ] **Um contato que não seja público** (e-mail do Órbita) para dúvidas e pedidos sobre dados. Hoje só existe a página de recados do GitHub, que pede conta e é pública.
- [ ] Doação e galeria de temas da comunidade.

## 7. Decisões em aberto

- [ ] **Conector do Órbita para as IAs** (pedido de Dan, 29/12/2026; **começar só quando ele voltar de viagem**, não prende o lançamento). A pessoa acha o Órbita na lista de conectores, instala, entra com o Google e a IA lê e escreve no programa: cadernos, ideias, projetos, tarefas, agenda.
  - **O que manda:** funcionar no **iPad e no celular**. Por isso é um conector na internet, e não um que roda só no computador.
  - **Desenho proposto:** o conector entra como mais um aparelho da sincronização (`docs/decisoes/0012-sincronizacao.md`), com o mesmo motor. Não guarda os dados, só a autorização de acesso, trancada. Só serve para quem liga a sincronização.
  - **Consentimento:** instalar é aceitar. Uma tela só, com Saúde em destaque; nenhum aviso repetido. Tudo com desfazer.
  - **Limites lidos em 29/12/2026 (conferir de novo antes de começar):** a lista do ChatGPT proíbe dados de saúde, então lá vai sem Saúde e Cuidado; no Gemini, só nos Estados Unidos e em inglês; o Claude aceita com verificação automática e plano pago de quem envia.
  - **Custo (estimativa, hospedagem da Cloudflare):** mínimo de US$ 5 por mês, a conta toda. Com 10 pedidos por pessoa por dia: até umas 100 pessoas, US$ 5; mil, de US$ 6 a 10; dez mil, de US$ 23 a 65. Dá para pôr um teto de gasto. Falta medir se o caderno grande cabe na memória do plano (128 MB).
  - **Etapas (Opus):** (1) prova com dados inventados; (2) o resto do programa; (3) no ar só para Dan, no Claude do iPad; (4) enviar para as listas. A tabela de `site/privacidade.html` muda junto com a etapa que publicar.
- [ ] Nome Órbita no INPI (e o domínio orbita.arcano3.com.br).
- [ ] Conta de desenvolvedor da Apple: individual ou de empresa.
- [ ] Motor de temas compartilhado com o Escuta ou separado; como o Escuta recebe o motor de leitura.
- [ ] As páginas públicas do `orbita-versoes` saem da branch `claude/orbita-setup-planning-cfbqzz`. Trocar exige mudar também a origem do GitHub Pages (não trocar sem combinar: ela serve as páginas exigidas pelo Google).

## Onde está o código

- A `main` do `-rbita` foi avançada em 12/11/2026 até a branch de trabalho (`claude/awesome-allen-kkfoij`), duas vezes no mesmo dia (depois, com Estudos, Dinheiro, Organização, Leitura, quadro infinito, referência pela IA, "minha letra" e PDF digitalizado nas Fontes, ainda não publicados: a versão no ar continua 0.51.1; ao publicar, recompilar o motor do navegador com `pnpm motor`, porque o Rust mudou); antes, tinha parado em 25/10. **Ao terminar uma rodada, levar o trabalho para a `main`** (com `[skip ci]` na mensagem quando a versão já estiver publicada, para não montar o instalador do Windows à toa).
