# Compila o BlueScreen em app\target\lychee\bluescreen.exe (de lá ele acha app\wwwroot).
#   .\montar.ps1
#   .\montar.ps1 -Testes [-Parte 1/3]     só os testes; a esteira divide os pacotes entre máquinas
#   .\montar.ps1 -Servidor               só o servidor de plugins da equipe, em app\target\lychee
#   .\montar.ps1 -Pacote [-Versao 3.0.1] [-Fonte <atualizacao.json>] [-Apk <app.apk>] [-Saida <pasta>]
#        monta <Saida>\BlueScreen (o que se instala), BlueScreen-<versão>-windows-x64.zip e BlueScreen-Setup-<versão>.exe.
#        -SoPasta para na pasta. Sem -Fonte vale o atualizacao.json daqui, se existir: o endereço e a chave pública de quem publica.
#        A assinatura do zip é outro passo, no PC de quem publica: ferramentas\assinar.lych
# O compilador é o de compilador.ps1; -Lychee ou BLUESCREEN_LYCHEE usam outro.
param([string]$Lychee = $env:BLUESCREEN_LYCHEE, [switch]$Testes, [string]$Parte = '1/1', [switch]$Servidor, [switch]$Pacote, [string]$Versao = '', [string]$Fonte = '', [string]$Apk = '', [string]$Saida = '', [switch]$SoPasta)
$ErrorActionPreference = 'Stop'
if (-not $Lychee) { $Lychee = & (Join-Path $PSScriptRoot 'compilador.ps1') }
function Feito([string]$what) { if ($LASTEXITCODE) { throw $what } }
# as bibliotecas do lychee.mod, na versão e com a soma do lychee.lock; com elas já baixadas não usa a rede
Push-Location $PSScriptRoot
try { & $Lychee get; Feito 'não deu para baixar as bibliotecas do lychee.mod' } finally { Pop-Location }
if ($Testes) {
  if ($Parte -notmatch '^([1-9]\d?)/([1-9]\d?)$' -or [int]$Matches[1] -gt [int]$Matches[2]) { throw "-Parte é 1/3, 2/3..." }
  $which = [int]$Matches[1] - 1; $of = [int]$Matches[2]
  # todo pacote que tem algum teste, sem lista para esquecer de atualizar
  $all = @(Get-ChildItem $PSScriptRoot -Directory | Where-Object { $_.Name -ne 'tests' -and (Select-String -Path "$($_.FullName)\*.lych" -Pattern '^test "' -Quiet) } | Sort-Object Name)
  $bad = @()
  for ($i = $which; $i -lt $all.Count; $i += $of) {
    Write-Host "== $($all[$i].Name)"
    & $Lychee test $all[$i].FullName
    if ($LASTEXITCODE) { $bad += $all[$i].Name }
  }
  if ($bad) { throw "teste falhou: $($bad -join ', ')" }
  return
}
$out = Join-Path $PSScriptRoot '..\target\lychee'
New-Item -ItemType Directory -Force $out | Out-Null
$icon = Join-Path $PSScriptRoot '..\..\assets\bluescreen.ico'
$main = Join-Path $PSScriptRoot 'main.lych'
$code = [regex]::Match([IO.File]::ReadAllText($main), '(?m)^const VERSION = "([^"]+)"').Groups[1].Value

if ($Servidor) {
  $exe = Join-Path $out 'bluescreen-plugin-server.exe'
  & $Lychee build (Join-Path $PSScriptRoot 'equipe\servidor.lych') -o $exe
  Feito 'o servidor de plugins não compilou'
  Write-Host "pronto: $((Resolve-Path $exe).Path)"
  return
}

if (-not $Pacote) {
  $exe = Join-Path $out 'bluescreen.exe'
  & $Lychee build $main -o $exe
  Feito 'não compilou (se o programa estiver aberto, feche-o antes)'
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
Copy-Item -Recurse (Join-Path $PSScriptRoot '..\wwwroot') (Join-Path $dist 'wwwroot')
& $Lychee run (Join-Path $tools 'juntar.lych') (Join-Path $dist 'wwwroot')
Feito 'não deu para juntar os arquivos da página'
if ($Apk) {
  # a página /instalar entrega o app do Android pela rede local
  Copy-Item -LiteralPath $Apk (Join-Path (New-Item -ItemType Directory -Force (Join-Path $dist 'wwwroot\mobile')) 'BlueScreen.apk')
}
foreach ($p in Get-ChildItem (Join-Path $PSScriptRoot '..\plugins') -Directory) {
  $to = New-Item -ItemType Directory -Force (Join-Path $dist "plugins\$($p.Name)")
  foreach ($f in 'plugin.json', 'ui.js', 'style.css', 'icon.svg', 'icon.png', 'GUIA.md') { if (Test-Path "$($p.FullName)\$f") { Copy-Item "$($p.FullName)\$f" $to } }
}
# a biblioteca dos servidores de plugin em Node e Python; o núcleo a copia para a pasta da pessoa
Copy-Item -Recurse (Join-Path $PSScriptRoot '..\sdk') (Join-Path $dist 'sdk')
Copy-Item (Join-Path $PSScriptRoot '..\..\LICENSE'), (Join-Path $PSScriptRoot '..\..\THIRD-PARTY-NOTICES.md') $dist
[IO.File]::WriteAllText((Join-Path $dist 'versao.txt'), $Versao)
# para quem se atualiza do repositório saber de que commit partiu (origem\origem.lych)
if ($SoPasta -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot '..\..\.git'))) {
  $commit = & git.exe -C $PSScriptRoot rev-parse HEAD
  if (-not $LASTEXITCODE) { [IO.File]::WriteAllText((Join-Path $dist 'compilado.txt'), $commit) }
}
if (-not $Fonte) { $own = Join-Path $PSScriptRoot 'atualizacao.json'; if (Test-Path -LiteralPath $own) { $Fonte = $own } }
if ($Fonte) { Copy-Item -LiteralPath $Fonte (Join-Path $dist 'atualizacao.json') }
& $Lychee run (Join-Path $tools 'listar.lych') $dist
Feito 'não deu para listar os arquivos'
if ($SoPasta) { Write-Host "pasta em $dist"; return }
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
