# 0015 · Guardar o banco em pedaços na versão de navegador

24/12/2026 · decidido e feito.

## O problema

No navegador, o banco vive na memória e uma cópia trancada fica guardada no aparelho. Até a 0.59, cada mudança trancava e regravava **o banco inteiro** num valor só. Medido em 24/12/2026, no Chrome:

- com 122 MB de dados (umas 80 fotos), cada mudança parava a tela por cerca de 0,7 segundo;
- acima de uns 127 MB, o Chrome e o Edge **recusam gravar** ("serialized keys and/or value are too large"): dali em diante nada mais era guardado.

## O que foi decidido

O banco é guardado em **pedaços de 256 KB**, cada um trancado à parte. A cada mudança, só os pedaços que mudaram são trancados e gravados, junto com um "mapa" (tamanho do banco e a tranca de cada pedaço). Tudo vai numa gravação só do aparelho: ou entra inteiro, ou não entra nada.

- O motor (`crates/partes`) escuta as escritas do SQLite e marca quais pedaços mudaram. Ler um pedaço usa a leitura do próprio SQLite, sem copiar o banco inteiro.
- A memória do banco cresce em passos de 16 MB, em vez de dobrar de tamanho.
- Cada pedaço é amarrado ao seu lugar: trocado, faltando ou de outra gravação, o Órbita avisa que os dados estão incompletos em vez de abrir pela metade.
- **Quem vem da 0.59 não faz nada:** o formato antigo abre normalmente e vira pedaços na primeira mudança.
- Restaurar um backup troca tudo de uma vez. Se falhar no meio, os dados de antes continuam lá. As duas cópias "de antes da restauração" mais novas ficam guardadas.

## Resultado medido

Com 303 MB (200 fotos e 60 páginas escritas): cada mudança grava cerca de 1 MB em 11 milésimos de segundo, sem parar a tela; abrir leva 1,9 segundo num computador comum.

## O que foi descartado

- **SQLite direto no armazenamento do navegador (OPFS):** exige um processo separado, muda o motor inteiro e o Safari tem limites próprios. Pode voltar a ser olhado se os bancos passarem de algo como 1 GB.
- **Guardar as fotos fora do banco:** o backup e a sincronização contam com um banco só, igual ao do Windows.

## Limites que continuam

- O banco inteiro ainda fica na memória enquanto o Órbita está aberto. No iPad, quem decide quanto um site pode usar é o Safari.
- No Windows nada muda: lá o banco é um arquivo criptografado.
