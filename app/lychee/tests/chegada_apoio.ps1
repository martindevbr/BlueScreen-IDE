# O que os dois testes da chegada usam: o antigo instalado de verdade, os pedidos a ele e as conferências.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'só numa máquina do GitHub' }
$last = '2.6.3'
$token = 'chegada' * 6
$key = "--chave-de-teste=$token"
$w = Join-Path $env:RUNNER_TEMP 'chegada'; New-Item -ItemType Directory -Force $w | Out-Null
$dir = Join-Path $env:LOCALAPPDATA 'Programs\BlueScreen'
$exe = Join-Path $dir 'BlueScreen.exe'
$old = Join-Path $env:USERPROFILE '.bluescreen'
$new = Join-Path $env:USERPROFILE '.bluescreen-lychee'
$inno = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{6B3F2D1A-9C4E-4E8B-A7D2-B1E5C0F3A9D4}_is1'
$script:bad = 0
function Check([string]$what, [bool]$ok, $extra = '') { if ($ok) { "ok     $what" } else { $script:bad++; "FALHOU $what  ($extra)" } }
function Git { & git.exe @args 2>&1 | Out-Null; if ($LASTEXITCODE) { throw "git $args" } }
function Api([string]$path, $body = $null) {
  $h = @{ 'x-bluescreen' = 'ui'; 'x-bluescreen-token' = $token }
  if ($null -eq $body) { return Invoke-RestMethod "http://127.0.0.1:4747/api/$path" -Headers $h -TimeoutSec 20 }
  Invoke-RestMethod "http://127.0.0.1:4747/api/$path" -Method Post -Headers $h -Body $body -ContentType 'application/json' -TimeoutSec 60
}
function Until([int]$seconds, [scriptblock]$f) {
  $end = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $end) { try { $x = & $f; if ($x) { return $x } } catch { }; Start-Sleep -Milliseconds 500 }
}
function Photo([string]$name) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height
  [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $b.Size); $i.Save("$w\$name.png")
}
function Ours { @(Get-Process BlueScreen -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$dir*" }) }
# o que a pessoa tem, fora o que o antigo reescreve sozinho
function Get-Data { (Get-ChildItem $old -Recurse -File | Where-Object { $_.Name -in 'settings.json', 'dado.txt', 'plugins.json' } | Sort-Object FullName | ForEach-Object { $_.FullName + (Get-FileHash $_.FullName).Hash }) -join "`n" }
function Update {
  $c = Api 'update/check?fresh=1'; if ($c.behind -lt 1 ) { throw "o antigo não viu a versão nova: $($c | ConvertTo-Json -Compress)" }
  Api 'update/apply' '{}' | Out-Null
  $s = Until 300 { $x = Api 'update/status'; if (-not $x.running) { $x } }
  if (-not $s.done) { throw "o antigo não se atualizou: $($s.error)`n$($s.tail -join "`n")" }
  $before = (Api 'config').pid
  Api 'update/restart' '{}' | Out-Null
  $before
}
function Log { Get-Content -Encoding utf8 "$new\bluescreen.log" -ErrorAction SilentlyContinue | Select-Object -Last 25 }

function Install-Old {
  & gh release download "v$last" -R martindevbr/BlueScreen-IDE -p "BlueScreen-Setup-$last.exe*" -D $w; if ($LASTEXITCODE) { throw 'download' }
  $setup = "$w\BlueScreen-Setup-$last.exe"
  if ((Get-FileHash $setup).Hash -ne ((Get-Content "$setup.sha256") -split '\s')[0]) { throw 'soma do instalador' }
  Start-Process $setup '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/TASKS=desktopicon' -Wait
  Check 'o antigo se instala' (Test-Path $exe) $dir
}
# o que a pessoa já tinha, e o antigo aberto
function Start-Old {
  New-Item -ItemType Directory -Force "$old\plugin-data\meu\files" | Out-Null
  Set-Content -Encoding ascii "$old\plugin-data\meu\files\dado.txt" 'dado'
  Set-Content -Encoding ascii "$old\settings.json" '{"terminal":"pwsh"}'
  Set-Content -Encoding ascii "$old\automation.json" '{"clis":[],"flows":[{"id":"f1","name":"De hora em hora","description":"","active":true,"locked":false,"folder":"","nodes":[{"id":"t","type":"trigger.schedule","title":null,"params":{"mode":"interval","every_minutes":600},"position":[60.0,100.0],"disabled":false}],"edges":[],"updated_at":null,"next_run":null}],"folders":[],"folder_colors":{},"events":[],"runs":[]}'
  $env:BLUESCREEN_PROVA_MS = '25000'
  Start-Process $exe $key
}
