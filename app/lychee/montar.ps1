# Compila o núcleo em Lychee e põe o programa em app\target\lychee\bluescreen.exe (de lá ele acha app\wwwroot).
#   .\montar.ps1 [-Lychee <lychee.exe>] [-Testes]
param([string]$Lychee = $env:LYCHEE_EXE, [switch]$Testes)
$ErrorActionPreference = 'Stop'
if (-not $Lychee) { $Lychee = 'lychee' }
if ($Testes) {
  foreach ($p in 'win', 'base', 'hub', 'rx', 'work', 'watch', 'big', 'vcs', 'term', 'tasks', 'kits', 'lang', 'lint', 'plugins', 'cofre', 'atualizar', 'srv') {
    & $Lychee test (Join-Path $PSScriptRoot $p)
    if ($LASTEXITCODE) { throw "teste falhou: $p" }
  }
}
$out = Join-Path $PSScriptRoot '..\target\lychee'
New-Item -ItemType Directory -Force $out | Out-Null
$exe = Join-Path $out 'bluescreen.exe'
& $Lychee build (Join-Path $PSScriptRoot 'main.lych') -o $exe
if ($LASTEXITCODE) { throw 'não compilou (se o programa estiver aberto, feche-o antes)' }
Write-Host "pronto: $((Resolve-Path $exe).Path)"
