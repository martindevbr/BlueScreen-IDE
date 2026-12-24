@echo off
rem Instala o BlueScreen no seu usuario, sem administrador.
rem   dois cliques                         baixa a ultima versao publicada, confere o SHA-256 e abre o instalador
rem   "Instalar BlueScreen.cmd" compilar   faz o instalador com o codigo desta pasta
setlocal
set "BS_HERE=%~dp0"
set "BS_FILE=%~f0"
set "BS_MODE=%~1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f = [IO.File]::ReadAllText($env:BS_FILE); iex $f.Substring($f.LastIndexOf('#PS#'))"
if errorlevel 1 pause
exit /b
#PS#
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try {
  if ($env:BS_MODE -eq 'compilar') {
    $dir = Join-Path $env:BS_HERE 'app\target\lychee\pacote'
    & (Join-Path $env:BS_HERE 'app\lychee\montar.ps1') -Pacote -Saida $dir
    $setup = (Get-ChildItem $dir -Filter 'BlueScreen-Setup-*.exe' | Sort-Object LastWriteTime)[-1].FullName
  } else {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    Write-Host 'Procurando a ultima versao...'
    $r = Invoke-RestMethod 'https://api.github.com/repos/martindevbr/BlueScreen-IDE/releases/latest'
    $exe = @($r.assets | Where-Object { $_.name -match '^BlueScreen-Setup-[\d.]+\.exe$' })[0]
    $sum = @($r.assets | Where-Object { $exe -and $_.name -eq "$($exe.name).sha256" })[0]
    if (-not $exe -or -not $sum) { throw "a versao $($r.tag_name) nao tem o instalador do Windows" }
    # uma pasta nova: nada que ja estivesse em Temp fica ao lado do instalador
    $dir = (New-Item -ItemType Directory (Join-Path $env:TEMP "BlueScreen-$([Guid]::NewGuid().ToString('N'))")).FullName
    $setup = Join-Path $dir $exe.name
    Write-Host "Baixando $($exe.name) ($([Math]::Round($exe.size / 1MB)) MB)..."
    Invoke-WebRequest -UseBasicParsing $exe.browser_download_url -OutFile $setup
    Invoke-WebRequest -UseBasicParsing $sum.browser_download_url -OutFile "$setup.sha256"
    $want = ([IO.File]::ReadAllText("$setup.sha256") -split '\s')[0]
    if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne $want) {
      Remove-Item -LiteralPath $setup
      throw 'o arquivo baixado nao confere com o SHA-256 publicado e foi apagado'
    }
  }
  Start-Process -FilePath $setup
} catch {
  Write-Host "Nao deu para instalar: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
