# Órbita

Organizador de vida gratuito para pessoas neurodivergentes (autistas, com TDAH, dislexia, altas habilidades e outras), em português, com os dados no próprio aparelho e interface totalmente personalizável.

Este é o repositório público do código-fonte do Órbita. Para baixar o aplicativo, consulte as [versões publicadas no GitHub](https://github.com/DanielSampaioRodrigues/orbita-versoes/releases).

## O que é

O Órbita ajuda quem tem muitas ideias e muitas frentes ao mesmo tempo a capturar, priorizar, pausar sem culpa e retomar, sem abrir mão da previsibilidade. Reúne ideias e projetos, tempo e rotina, energia, dinheiro, saúde, cuidado psicológico e psiquiátrico, vida acadêmica, lazer, compras, pets, caderno e leitura de livros.

## Documentos

- [Especificação completa](docs/especificacao.md): visão, princípios de design, módulos, personalização, privacidade, IA, arquitetura e ondas de construção.
- [O que falta](docs/o-que-falta.md): a lista conferida no código.
- [CLAUDE.md](CLAUDE.md): orientações para o Claude Code trabalhar neste repositório.

## Como usar

- **iPad, celular e outros computadores:** pelo navegador, em https://danielsampaiorodrigues.github.io/orbita-versoes/app/
- **Windows:** pelo instalador da [versão mais recente](https://github.com/DanielSampaioRodrigues/orbita-versoes/releases/latest).

O Windows pode mostrar "O Windows protegeu o computador", porque o instalador ainda não tem assinatura digital: clique em **Mais informações** e depois em **Executar assim mesmo**.

## Onde está cada coisa

- `apps/desktop`: o app (interface em React, parte nativa em Rust com Tauri 2).
- `crates/motor-web`: o mesmo banco do Windows, compilado para o navegador.
- `packages`: partes reaproveitáveis, como o leitor de livros.
- `site`: as páginas públicas (início, como instalar, privacidade).
- `docs`: especificação, decisões e o que falta.

## Licença

Órbita © 2026 Daniel Sampaio Rodrigues. O Órbita é software livre, distribuído sob a [GNU GPL versão 3](LICENSE), com um termo adicional de atribuição de autoria descrito em [AVISO.md](AVISO.md). Você pode usar, estudar, modificar e redistribuir o código; quem distribuir versões modificadas precisa mantê-las abertas sob a mesma licença.
