# Compila o núcleo em Lychee e põe o programa em app\target\lychee\bluescreen.exe (de lá ele acha app\wwwroot).
#   .\montar.ps1 [-Lychee <lychee.exe>] [-Testes]
#   .\montar.ps1 -Pacote [-Versao 3.0.1] [-Fonte <atualizacao.json>] [-Saida <pasta>]
#        monta <Saida>\BlueScreen (o que se instala), BlueScreen-<versão>-windows-x64.zip e BlueScreen-Setup-<versão>.exe.
#        A assinatura do zip é outro passo, no PC de quem publica: ferramentas\assinar.lych
param([string]$Lychee = $env:BLUESCREEN_LYCHEE, [switch]$Testes, [switch]$Pacote, [string]$Versao = '', [string]$Fonte = '', [string]$Saida = '')
$ErrorActionPreference = 'Stop'
if (-not $Lychee) { $Lychee = 'lychee' }
function Feito([string]$what) { if ($LASTEXITCODE) { throw $what } }
if ($Testes) {
  foreach ($p in 'win', 'base', 'hub', 'rx', 'work', 'watch', 'big', 'vcs', 'kits', 'tasks', 'term', 'lang', 'lint', 'plugins', 'automator', 'nativo', 'janela', 'cofre', 'captura', 'atualizar', 'instalar', 'trust', 'entry', 'srv') {
    & $Lychee test (Join-Path $PSScriptRoot $p)
    Feito "teste falhou: $p"
  }
}
$out = Join-Path $PSScriptRoot '..\target\lychee'
New-Item -ItemType Directory -Force $out | Out-Null
$loader = Join-Path $PSScriptRoot 'nativo\WebView2Loader.dll'
$icon = Join-Path $PSScriptRoot '..\..\assets\bluescreen.ico'
$main = Join-Path $PSScriptRoot 'main.lych'
$code = [regex]::Match([IO.File]::ReadAllText($main), '(?m)^const VERSION = "([^"]+)"').Groups[1].Value

if (-not $Pacote) {
  $exe = Join-Path $out 'bluescreen.exe'
  & $Lychee build $main -o $exe
  Feito 'não compilou (se o programa estiver aberto, feche-o antes)'
  Copy-Item $loader $out -Force
  Write-Host "pronto: $((Resolve-Path $exe).Path)"
  return
}

if (-not $Versao) { $Versao = $code }
if (-not $Saida) { $Saida = Join-Path $out 'pacote' }
New-Item -ItemType Directory -Force $Saida | Out-Null
$Saida = (Resolve-Path $Saida).Path
$dist = Join-Path $Saida 'BlueScreen'
if (Test-Path -LiteralPath $dist) { Remove-Item -Recurse -Force -LiteralPath $dist }
New-Item -ItemType Directory -Force $dist | Out-Null
# a versão entra só na compilação; o main.lych do repositório fica como está
$tmp = Join-Path $PSScriptRoot 'main-pacote.lych'
try {
  [IO.File]::WriteAllText($tmp, [IO.File]::ReadAllText($main).Replace("const VERSION = `"$code`"", "const VERSION = `"$Versao`""))
  & $Lychee build $tmp -o (Join-Path $dist 'BlueScreen.exe')
  Feito 'não compilou'
} finally { Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue }
$tools = Join-Path $PSScriptRoot 'ferramentas'
& $Lychee run (Join-Path $tools 'selar.lych') (Join-Path $dist 'BlueScreen.exe') $icon $Versao 'BlueScreen'
Feito 'não deu para pôr o ícone e a versão'
Copy-Item $loader, (Join-Path $PSScriptRoot 'nativo\WebView2Loader.LICENSE.txt'), (Join-Path $PSScriptRoot 'nativo\WebView2Loader.NOTICE.txt') $dist
Copy-Item -Recurse (Join-Path $PSScriptRoot '..\wwwroot') (Join-Path $dist 'wwwroot')
foreach ($p in Get-ChildItem (Join-Path $PSScriptRoot '..\plugins') -Directory) {
  $to = New-Item -ItemType Directory -Force (Join-Path $dist "plugins\$($p.Name)")
  foreach ($f in 'plugin.json', 'ui.js', 'style.css', 'icon.svg', 'icon.png', 'GUIA.md') { if (Test-Path "$($p.FullName)\$f") { Copy-Item "$($p.FullName)\$f" $to } }
}
# a biblioteca dos servidores de plugin em Node e Python; o núcleo a copia para a pasta da pessoa
Copy-Item -Recurse (Join-Path $PSScriptRoot '..\sdk\scripts') (New-Item -ItemType Directory -Force (Join-Path $dist 'sdk'))
Copy-Item (Join-Path $PSScriptRoot '..\..\LICENSE'), (Join-Path $PSScriptRoot '..\..\THIRD-PARTY-NOTICES.md') $dist
[IO.File]::WriteAllText((Join-Path $dist 'versao.txt'), $Versao)
if ($Fonte) { Copy-Item -LiteralPath $Fonte (Join-Path $dist 'atualizacao.json') }
$zip = Join-Path $Saida "BlueScreen-$Versao-windows-x64.zip"
& $Lychee run (Join-Path $tools 'compactar.lych') $dist $zip
Feito 'não deu para compactar'
$setup = Join-Path $Saida 'instalador.exe'
& $Lychee build (Join-Path $tools 'instalador.lych') -o $setup
Feito 'o instalador não compilou'
& $Lychee run (Join-Path $tools 'selar.lych') $setup $icon $Versao 'Instalador do BlueScreen'
Feito 'não deu para pôr o ícone no instalador'
& $Lychee run (Join-Path $tools 'empacotar.lych') $setup $zip (Join-Path $Saida "BlueScreen-Setup-$Versao.exe")
Feito 'não deu para montar o instalador'
Remove-Item -LiteralPath $setup
Write-Host "pacote em $Saida"
