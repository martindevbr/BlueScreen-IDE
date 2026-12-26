# Dá o caminho do compilador Lychee desta versão do BlueScreen. Na primeira vez baixa do GitHub e confere a soma; depois
# usa o que está em app\target\compilador. Para trocar de versão, mude as duas linhas abaixo (a soma está no SHA256SUMS
# do Release do Lychee).
$ErrorActionPreference = 'Stop'
$ver = '0.48.0'
$sum = '55cd0fbe984ca50e8d65bd2e50265cfb6619163c15ea523402e0de83372b992b'

$dir = Join-Path $PSScriptRoot "..\target\compilador\$ver"
$zip = Join-Path $dir 'lychee.zip'
New-Item -ItemType Directory -Force $dir | Out-Null
if (-not (Test-Path -LiteralPath $zip)) {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -UseBasicParsing "https://github.com/martindevbr/lychee/releases/download/v$ver/lychee-windows-x86_64.zip" -OutFile "$zip.parte"
  Move-Item -LiteralPath "$zip.parte" $zip
}
# conferido a cada vez, e o programa sai sempre do zip conferido
$got = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
if ($got -ne $sum) {
  Remove-Item -LiteralPath $zip
  throw "o compilador baixado não é o esperado (SHA-256 $got) e foi apagado"
}
Expand-Archive -LiteralPath $zip -DestinationPath $dir -Force
(Resolve-Path (Join-Path $dir 'lychee.exe')).Path
