# Só para o BlueScreen em Rust instalado a partir do código: ao se atualizar pelo repositório ele chama este arquivo,
# com a pasta em que espera a versão nova. Para compilar, use lychee\montar.ps1.
param([string]$Out, [string]$Packages)
$ErrorActionPreference = 'Stop'
# aberto de dentro do PowerShell 7, este herda os módulos de lá, que não servem aqui
if ($PSVersionTable.PSVersion.Major -lt 6) { $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules" }
if (-not $Out) { throw 'use app\lychee\montar.ps1' }
& (Join-Path $PSScriptRoot 'lychee\montar.ps1') -Pacote -SoPasta -Saida $Out
# quem roda direto de app\target\release abre o programa de lá
$old = Join-Path $PSScriptRoot 'target\release'
if (Test-Path -LiteralPath $old) { Copy-Item -Force -LiteralPath (Join-Path $Out 'BlueScreen\BlueScreen.exe') (Join-Path $old 'bluescreen.exe') }
