# Lançamento do Órbita: loja da Microsoft e divulgação

Preparado em 24/12/2026. Os textos entre as linhas `inicio` e `fim` são para copiar e colar no cadastro da loja. As fotos estão em `docs/loja/`.

As regras da loja foram lidas nas páginas da Microsoft em 24/12/2026 (lista no fim). O formulário muda de vez em quando: se um campo tiver outro nome, vale o sentido.

## 1. O caminho, na ordem

| Passo | Quem faz | Quanto |
|---|---|---|
| 1. Testar a versão nova no Windows e no iPad (parte 2) | Dan | cerca de meia hora |
| 2. Decidir o endereço definitivo do navegador (parte 3) | Dan e Claude | uma conversa |
| 3. Cadastro de desenvolvedor na Microsoft (parte 4) | Dan | documento e selfie |
| 4. Reservar o nome e mandar três dados ao Claude (parte 4) | Dan | 5 minutos |
| 5. Montar a versão 1.0.0 com esses dados | Claude | uma rodada |
| 6. Preencher o envio com os textos daqui (partes 5 a 7) | Dan, com o Claude ao lado | uma sentada |
| 7. Esperar a revisão da Microsoft | Microsoft | alguns dias |
| 8. Pôr o botão da loja na página e divulgar | Claude e Dan | depois de aprovado |

A versão de lançamento precisa ser a **1.0.0**: a loja recusa número que começa em 0.

## 2. O teste antes de lançar

Só o que não dá para conferir sem aparelho de verdade. A lista completa está em `docs/o-que-falta.md`, parte 5.

**No Windows**

1. Abrir o Órbita: os cadernos, projetos e compromissos estão lá?
2. A janela cabe na tela, com o botão "Tudo" à vista?
3. Num documento do caderno, abrir o menu de enviar e escolher PDF. O arquivo sai com o texto?
4. Copiar uma foto e colar dentro de um documento.
5. Em Tudo, Ajuda, tocar em "Contar um problema": a página abre no navegador?
6. Ditar uma frase com o microfone.
7. Com a chave de IA, fazer um pedido no caderno e depois "Desfazer tudo o que a IA fez".

**No iPad**

1. Escrever com o Apple Pencil: a margem de ferramentas atrapalha a mão?
2. Rabiscar por cima de uma palavra: apaga? Apaga sem querer?
3. Digitar um texto longo com o teclado na tela: dá para ver onde está escrevendo?
4. Escrever algo e sair na mesma hora. Ao voltar, o fim está lá?
5. Colar uma foto dentro de um documento.

## 3. O endereço do navegador

No navegador, os dados ficam presos ao endereço. Mudar depois de divulgar obriga cada pessoa a levar os dados por cópia. Por isso a troca, se houver, vem antes da divulgação. Os passos e o cuidado com o endereço antigo estão em `docs/o-que-falta.md`, parte 6.

## 4. Cadastro e nome

1. Abrir **storedeveloper.microsoft.com** e escolher conta **individual**. É de graça só por esse endereço; por outros caminhos pode aparecer a tela antiga, com taxa.
2. Entrar com uma conta Microsoft e seguir a conferência de identidade: documento oficial e selfie, pelo celular.
3. O nome de editora que você escolher aparece na página da loja, para todo mundo.
4. No Partner Center, criar um aplicativo novo do tipo **MSIX** e reservar o nome **Órbita**. Se já tiver dono, tentar nesta ordem: "Órbita, organizador de vida", "Órbita Organizador".
5. Abrir a página de identidade do produto e mandar ao Claude os três dados: `Package/Identity/Name`, `Package/Identity/Publisher` e o nome de editora. Eles não são segredo.

O Claude põe esses dados em `apps/desktop/src-tauri/loja/identidade.json`, monta a 1.0.0 e entrega o arquivo `.msix` para enviar.

A Microsoft diz que a conferência de identidade vale no mundo todo, mas a lista de países não foi vista com o nome do Brasil. A primeira tela do cadastro tira a dúvida.

## 5. Respostas do formulário

| Pergunta | Resposta |
|---|---|
| Preço | Grátis, sem período de teste |
| Países | Todos (há quem fale português no mundo inteiro) |
| Categoria | Produtividade. Segunda categoria, se quiser: Estilo de vida |
| O aplicativo acessa, coleta ou transmite informação pessoal? | Sim |
| Política de privacidade | A página `privacidade.html` do endereço definitivo |
| Site | A página de início do endereço definitivo |
| Contato de suporte | O e-mail do Órbita, quando existir. Até lá, a página de recados do GitHub |
| Compras fora do sistema da Microsoft | Não marcar: o Órbita não vende nada |
| Testado para acessibilidade | **Não marcar ainda.** A regra pede conferência com o Narrador, a Lupa, o teclado na tela e o alto contraste do Windows. O Órbita foi conferido em contraste, teclado, nomes para leitor de tela e alto contraste (simulado), mas não com o Narrador, a Lupa e o teclado na tela de verdade |
| Instalar em outro disco | Deixar marcado |
| Cópia automática dos dados no OneDrive | Desmarcar: os dados do Órbita são criptografados com uma chave deste computador, e a cópia certa é a do próprio Órbita |
| Aceita caneta | Marcar |
| Usa IA generativa | Marcar. É obrigatório, mesmo com a IA sendo opcional |

**Classificação de idade.** É um questionário. Escolher a categoria de utilitário ou produtividade. Não há violência, sexo, jogo, compra, conversa entre usuários, localização nem anúncio. Se perguntar sobre dados pessoais, responder que ficam no aparelho e só saem quando a pessoa liga uma função. Se perguntar sobre IA, responder que é opcional, com a chave da própria pessoa.

**Termos de licença**, se o campo aparecer: "Software livre, licença GPL-3.0. O código está na página do projeto."

## 6. Textos da loja (português do Brasil)

**Descrição curta** (só os primeiros 270 caracteres aparecem em alguns lugares)

<!-- inicio:curta -->
Um organizador de vida calmo e gratuito, feito para pessoas neurodivergentes. Agenda, cadernos, projetos, estudos e saúde num lugar só. Sem anúncio, sem conta e sem cobrança. O que você escreve fica no seu aparelho, criptografado.
<!-- fim:curta -->

**Descrição** (sem endereço de internet: a loja não aceita)

<!-- inicio:descricao -->
O Órbita é um lugar calmo para o seu dia, as suas ideias e os seus estudos. É gratuito, em português, e foi feito para pessoas neurodivergentes: autistas, com TDAH, dislexia, altas habilidades e outras.

A primeira tela mostra o dia como uma roda. Por dentro, o tempo: o que está acontecendo, o que vem depois e quanto falta. Por fora, a sua energia.

O QUE CABE NELE
Você escolhe os espaços que quer usar e esconde os outros: Agenda, Rotinas, Foco, Ideias, Projetos, Organização, Caderno, Estudos, Leitura, Saúde, Dinheiro, Compras, Pets e Lazer.

COMO ELE SE COMPORTA
Nada muda sem aviso. Uma versão nova mostra o que mudou.
Pouco estímulo desde o começo. Sem som e sem notificação insistente. O botão da lua deixa a tela ainda mais calma.
Sem culpa. Pausar vale. Não há sequência que zera nem pontos que você perde.
Anotar leva segundos. Há um campo só, no alto das telas, para anotar ou procurar.
Voltar é fácil. Projetos, livros e cadernos lembram onde você parou.
Do jeito que você lê melhor. Letras para dislexia, tamanho, espaço e cores mudam em Aparência. Tudo funciona pelo teclado.

O CADERNO
Escreva à mão com caneta, lápis, marca-texto e borracha, em papel pautado, quadriculado ou liso. Dá para digitar, colar imagens, gravar a aula enquanto escreve e deixar um trabalho nas regras da ABNT ou da APA.

OS SEUS DADOS SÃO SEUS
O que você escreve fica no seu aparelho, criptografado. O Órbita não tem servidor, anúncio nem rastreamento, não pede conta e funciona sem internet. Algo só sai do aparelho quando você liga uma função que precisa disso, como sincronizar.

INTELIGÊNCIA ARTIFICIAL, SÓ SE VOCÊ QUISER
Nenhuma função depende dela. Quem quer usar põe a chave da própria conta em um serviço de IA ou usa um modelo no próprio computador. O que a IA escreve pode ter erro: confira antes de usar. No caderno, dá para desfazer tudo o que ela fez. Uma resposta imprópria pode ser denunciada no menu da conversa, em "Contar uma resposta ruim".

O QUE ELE NÃO É
O Órbita ajuda a organizar. Não faz diagnóstico e não substitui atendimento médico nem psicológico.

O código é aberto, com a licença GPL-3.0.
<!-- fim:descricao -->

**Recursos** (um por linha; a loja põe as bolinhas)

<!-- inicio:recursos -->
O dia numa roda: o tempo por dentro, a energia por fora
Um campo só para anotar ou procurar, em qualquer tela
Uma lista do dia que não precisa ser escrita de novo amanhã
Cadernos para escrever à mão, digitar e colar imagens
Gravar a aula junto com o que você escreve
Trabalhos nas regras da ABNT ou da APA, prontos para o Word e em PDF
Agenda, rotinas e um timer de foco com pausa sem culpa
Projetos que lembram onde você parou
Leitor de livros e PDFs com marcações e régua de leitura
Remédios, exames, vacinas e um resumo para levar à consulta
Contas, compras, pets e lazer, se você quiser
Ditado por voz que funciona sem internet
Letras para dislexia, tamanho, espaço e cores do seu jeito
Botão de baixo estímulo sempre à vista
Dados criptografados no aparelho, sem conta e sem anúncio
Cópia de segurança num arquivo só
Sincronizar com o iPad e outros aparelhos pelo seu Google Drive, se você quiser
IA opcional, com a sua própria chave
<!-- fim:recursos -->

**Termos de busca**, se o campo aparecer: organizador, TDAH, autismo, dislexia, caderno, agenda, estudos

**Novidades desta versão:** deixar em branco no primeiro envio, como a loja pede.

## 7. Fotos e legendas

Todas em 2732 por 1536, com dados inventados. O ícone para o campo "App tile icon" é o `icone-300.png`.

| Foto | Legenda |
|---|---|
| `1-hoje.png` | A primeira tela é a roda do dia. Por dentro, o tempo. Por fora, a sua energia. |
| `2-caderno.png` | Um caderno para escrever à mão. A folha ocupa a tela e as ferramentas ficam na margem. |
| `3-agenda.png` | A semana inteira, com os compromissos de cada dia. |
| `4-cadernos.png` | A estante, com a capa que você escolher para cada caderno. |
| `5-tudo.png` | Todos os espaços. Você põe na barra os que usa e esconde os outros. |
| `6-hoje-de-noite.png` | De noite, a tela escurece junto com o sistema. |

## 8. Para quem revisa na Microsoft (em inglês)

**Por que o pacote pede `runFullTrust`** (campo sobre permissões restritas)

<!-- inicio:confianca -->
Órbita is a desktop (Win32) application built with Tauri and packaged as MSIX. It needs runFullTrust because the main executable is a full-trust Win32 process that hosts its interface in WebView2. The capability is used only to run the app itself: to read and write its own encrypted database, to open and save files the user picks in the system dialogs, to run offline speech recognition inside the app, to show an icon near the clock and a global shortcut for quick notes, and to unlock with Windows Hello if the user turns it on. The app does not install services or drivers, does not ask for elevation, and does not change system settings.
<!-- fim:confianca -->

**Notas para a revisão**

<!-- inicio:notas -->
The interface is in Brazilian Portuguese only. No account or sign-in is needed: on first run, choose the spaces ("Escolher tudo" selects all) and press the button at the bottom.

Data: everything the user writes is stored locally, encrypted, in the ".orbita" folder of the user profile, so that uninstalling does not destroy personal notes. To erase it: Tudo > Ajustes > Segurança > "Apagar tudo deste aparelho".

Generative AI is optional and off by default. It only works after the user adds their own API key (Anthropic, OpenAI, Google, xAI or Maritaca) or a local model, in Ajustes > Inteligência artificial. No key is included, and every other feature can be reviewed without one. To report an inappropriate answer: menu of the AI conversation > "Contar uma resposta ruim", or Tudo > Ajuda > "Contar um problema".

Health: the user can write down medicines, exams, vaccines and energy level. These are personal notes. The app gives no diagnosis or medical advice, and nothing is sent anywhere unless the user turns on sync or AI.

Microphone: used only when the user presses dictate or record. Speech recognition runs offline after a one-time model download.

Updates: this package does not update itself. Updates come from the Store.
<!-- fim:notas -->

## 9. Texto para divulgar

Curto, para grupo ou rede. Trocar `[endereço]` pelo definitivo.

<!-- inicio:divulgar -->
Fiz um organizador de vida para pessoas neurodivergentes. Chama Órbita.

Tem agenda, cadernos, projetos, estudos, saúde e contas, e você esconde o que não usa. Não tem sequência que zera, som nem anúncio. Pausar vale.

É de graça, em português, e não pede conta. O que você escreve fica no seu aparelho.

Funciona no Windows e, pelo navegador, no iPad, no celular e no computador: [endereço]

Ainda vai ter coisa para acertar. Se algo incomodar, me conta.
<!-- fim:divulgar -->

## 10. Depois de aprovado

- Pôr o botão da loja em `site/index.html` e `site/instalar.html`, e tirar dali o passo do aviso "O Windows protegeu o computador" para quem vem pela loja.
- Cada versão nova vai para os três lugares: página, navegador e loja. O texto de `notas-da-versao.md`, resumido, vai em "Novidades desta versão" (até 1.500 caracteres).

## De onde vieram as regras

- [Textos da página na loja](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/add-and-edit-store-listing-info)
- [Fotos e ícones](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images)
- [Declarações do produto](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/product-declarations)
- [Opções de envio e permissões restritas](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/manage-submission-options)
- [Classificação de idade](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/age-ratings)
- [Cadastro gratuito para pessoa física](https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/)
