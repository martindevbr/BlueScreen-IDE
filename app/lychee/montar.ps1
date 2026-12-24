# Compila o núcleo em Lychee e põe o programa em app\target\lychee\bluescreen.exe (de lá ele acha app\wwwroot).
#   .\montar.ps1 [-Lychee <lychee.exe>] [-Testes]
param([string]$Lychee = $env:LYCHEE_EXE, [switch]$Testes)
$ErrorActionPreference = 'Stop'
if (-not $Lychee) { $Lychee = 'lychee' }
if ($Testes) {
  foreach ($p in 'win', 'base', 'hub', 'rx', 'work', 'watch', 'big', 'vcs', 'term', 'srv') {
    & $Lychee test (Join-Path $PSScriptRoot $p)
    if ($LASTEXITCODE) { throw "teste falhou: $p" }
  }
}
& $Lychee build (Join-Path $PSScriptRoot 'main.lych')
if ($LASTEXITCODE) { throw 'não compilou' }
$out = Join-Path $PSScriptRoot '..\target\lychee'
New-Item -ItemType Directory -Force $out | Out-Null
Move-Item -Force (Join-Path $PSScriptRoot 'main.exe') (Join-Path $out 'bluescreen.exe')
Write-Host "pronto: $((Resolve-Path (Join-Path $out 'bluescreen.exe')).Path)"
