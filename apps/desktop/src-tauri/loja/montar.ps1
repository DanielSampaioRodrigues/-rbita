# Monta o pacote do Órbita para a loja da Microsoft (MSIX). Só roda no Windows, no GitHub.
#   montar.ps1 -Exe <orbita.exe> -Saida <arquivo.msix> [-Assinar]
# A loja assina o pacote sozinha. -Assinar usa um certificado inventado na hora, só para
# instalar e testar nesta máquina.
param([Parameter(Mandatory)][string]$Exe, [Parameter(Mandatory)][string]$Saida, [switch]$Assinar)
$ErrorActionPreference = "Stop"

$aqui = $PSScriptRoot
$id = Get-Content "$aqui/identidade.json" -Raw -Encoding utf8 | ConvertFrom-Json
$versao = (Get-Content "$aqui/../tauri.conf.json" -Raw -Encoding utf8 | ConvertFrom-Json).version
if ($versao -notmatch '^\d+\.\d+\.\d+$') { throw "Versão fora do padrão: $versao" }
if ($versao.StartsWith("0.")) { Write-Host "Aviso: a loja não aceita versão que começa em 0 ($versao). Serve só para teste." }

$sdk = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Sort-Object FullName | Select-Object -Last 1
if (-not $sdk) { throw "Falta o Windows SDK (makeappx)." }
$sdk = $sdk.DirectoryName
function Rodar([string]$programa, [string[]]$opcoes) {
  $texto = & "$sdk\$programa" @opcoes 2>&1
  if ($LASTEXITCODE -ne 0) { $texto | Out-Host; throw "$programa falhou ($LASTEXITCODE)." }
}

$pasta = Join-Path ([IO.Path]::GetTempPath()) "orbita-msix"
if (Test-Path $pasta) { Remove-Item $pasta -Recurse -Force }
New-Item $pasta -ItemType Directory | Out-Null
Copy-Item $Exe "$pasta/orbita.exe"
Copy-Item "$aqui/imagens" $pasta -Recurse

$ficha = Get-Content "$aqui/AppxManifest.xml" -Raw -Encoding utf8
$valores = @{ nome = $id.nome; editora = $id.editora; editoraVisivel = $id.editoraVisivel; titulo = $id.titulo; versao = "$versao.0" }
foreach ($v in $valores.GetEnumerator()) { $ficha = $ficha.Replace("{$($v.Key)}", [Security.SecurityElement]::Escape($v.Value)) }
[IO.File]::WriteAllText("$pasta/AppxManifest.xml", $ficha, [Text.UTF8Encoding]::new($false))

# Índice das imagens: é por ele que o Windows escolhe o tamanho certo do ícone.
$cfg = Join-Path ([IO.Path]::GetTempPath()) "orbita-priconfig.xml"
Rodar "makepri.exe" @("createconfig", "/cf", $cfg, "/dq", "pt-BR", "/pv", "10.0.0", "/o")
Rodar "makepri.exe" @("new", "/pr", $pasta, "/cf", $cfg, "/mn", "$pasta\AppxManifest.xml", "/of", "$pasta\resources.pri", "/o")

$destino = [IO.Path]::GetFullPath($Saida, (Get-Location).Path)
New-Item (Split-Path $destino) -ItemType Directory -Force | Out-Null
Rodar "makeappx.exe" @("pack", "/d", $pasta, "/p", $destino, "/o")

if ($Assinar) {
  $cert = New-SelfSignedCertificate -Type Custom -Subject $id.editora -KeyUsage DigitalSignature -CertStoreLocation "Cert:\CurrentUser\My" `
    -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
  $cer = Join-Path ([IO.Path]::GetTempPath()) "orbita-teste.cer"
  Export-Certificate -Cert $cert -FilePath $cer | Out-Null
  Import-Certificate -FilePath $cer -CertStoreLocation "Cert:\LocalMachine\TrustedPeople" | Out-Null
  Rodar "signtool.exe" @("sign", "/fd", "SHA256", "/sha1", $cert.Thumbprint, $destino)
}
Write-Host "Pacote pronto: $destino ($([Math]::Round((Get-Item $destino).Length / 1MB, 1)) MB, versão $versao.0)"
