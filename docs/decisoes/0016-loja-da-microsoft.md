# 0016 · Órbita na loja da Microsoft

24/12/2026 · pedido por Dan ("o Windows a gente consegue subir ele para a loja de graça"). O pacote está pronto e testado; falta o cadastro dele na Microsoft.

**Por que mudou.** A decisão 0009 tinha descartado a loja por causa da conta paga, da revisão e da espera. Hoje a conta de pessoa física é gratuita, e a loja resolve o maior tropeço de quem baixa o instalador da página: o aviso azul do Windows ("O Windows protegeu o computador"), que assusta e faz desistir. Na loja, a Microsoft assina o pacote e o aviso não aparece.

**Os dois caminhos continuam.** O instalador da página segue existindo, com a atualização de dentro do app (0009). Quem instala pela loja recebe as versões por ela: o Órbita percebe de onde veio (`src-tauri/src/pacote.rs`), esconde o atualizador próprio e, na primeira vez que abre uma versão nova, mostra o que mudou.

**O mesmo programa nos dois.** O pacote (`src-tauri/loja/montar.ps1`, MSIX) leva o mesmo `orbita.exe` do instalador. Os dados da loja (nome reservado e editora) ficam em `src-tauri/loja/identidade.json`; enquanto forem os de teste, o pacote só serve para testar.

**Onde ficam os dados.** O Windows apaga a pasta comum de um app da loja quando a pessoa desinstala. Para ninguém perder tudo assim, o Órbita da loja guarda os dados em `.orbita`, na pasta da pessoa. Se já existe um Órbita do instalador no computador, os dados dele são copiados na primeira vez, e um aviso diz que dali em diante vale só o novo. O original não é mexido.

**A versão precisa começar em 1.** A loja recusa versão que começa em 0. Por isso o lançamento deve ser a 1.0.0.

**Teste.** `scripts/teste-windows.cjs` roda num Windows de verdade do GitHub (alvo `loja` do workflow): instala a versão publicada, põe a nova por cima, instala o pacote da loja ao lado, confere os dados, desinstala, instala de novo e abre o Órbita sem as peças que não vêm com o Windows (`MSVCP140.dll`).

**Descartado:** só a loja (quem está em computador da escola ou do trabalho nem sempre tem a loja liberada) e certificado de assinatura pago (custo todo ano, sem necessidade com a loja).
