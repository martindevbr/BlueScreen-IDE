# A chegada pela atualização do BlueScreen em Rust, com o instalador publicado dele e o atualizador dele. Mexe na conta
# inteira (instala, usa a porta 4747 e ~/.bluescreen): só roda numa máquina do GitHub.
# O Rust se atualiza aqui pelo repositório, porque o endereço dos Releases está dentro dele; a troca dos arquivos e o
# reinício são os mesmos dos dois caminhos.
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

try {
  & gh release download "v$last" -R martindevbr/BlueScreen-IDE -p "BlueScreen-Setup-$last.exe*" -D $w; if ($LASTEXITCODE) { throw 'download' }
  $setup = "$w\BlueScreen-Setup-$last.exe"
  if ((Get-FileHash $setup).Hash -ne ((Get-Content "$setup.sha256") -split '\s')[0]) { throw 'soma do instalador' }
  Start-Process $setup '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/TASKS=desktopicon' -Wait
  Check 'o antigo se instala' (Test-Path $exe) $dir

  # o repositório de quem publica: a 2.6.3, e depois este ramo junto a ela
  $src = $PWD.Path
  $head = (& git.exe rev-parse HEAD).Trim(); $tag = (& git.exe rev-parse "v$last^{commit}").Trim()
  Git clone -q --bare . "$w\remoto.git"
  & git.exe -C "$w\remoto.git" for-each-ref --format='%(refname)' refs/heads | Where-Object { $_ -ne 'refs/heads/main' } | ForEach-Object { Git -C "$w\remoto.git" update-ref -d $_ }
  Git -C "$w\remoto.git" update-ref refs/heads/main $tag
  Git -C "$w\remoto.git" symbolic-ref HEAD refs/heads/main
  Git clone -q "$w\remoto.git" "$w\fonte"
  Git clone -q "$w\remoto.git" "$w\autor"
  foreach ($a in @('user.name', 'teste'), @('user.email', 'teste@exemplo.invalid')) { Git config --global $a[0] $a[1] }
  Push-Location "$w\autor"
  $merge = (& git.exe commit-tree "$head^{tree}" -p $tag -p $head -m 'a troca').Trim()
  Git reset -q --hard $merge
  # esta não abre: os programas da página dela não rodam
  foreach ($f in 'api.js', 'base.js', 'update.js') { Set-Content app\wwwroot\$f ')))' }
  Git commit -qam 'uma versao que nao abre'
  Git push -q origin HEAD:main
  Pop-Location
  Set-Content -Encoding ascii "$dir\source.txt" "$w\fonte"; Set-Content -Encoding ascii "$dir\local-build.txt" 'x'

  New-Item -ItemType Directory -Force "$old\plugin-data\meu\files" | Out-Null
  Set-Content -Encoding ascii "$old\plugin-data\meu\files\dado.txt" 'dado'
  Set-Content -Encoding ascii "$old\settings.json" '{"terminal":"pwsh"}'
  Set-Content -Encoding ascii "$old\automation.json" '{"clis":[],"flows":[{"id":"f1","name":"De hora em hora","description":"","active":true,"locked":false,"folder":"","nodes":[{"id":"t","type":"trigger.schedule","title":null,"params":{"mode":"interval","every_minutes":600},"position":[60.0,100.0],"disabled":false}],"edges":[],"updated_at":null,"next_run":null}],"folders":[],"folder_colors":{},"events":[],"runs":[]}'
  $env:BLUESCREEN_PROVA_MS = '25000'
  Start-Process $exe $key
  $c = Until 60 { Api 'config' }
  Check 'o antigo abre' ($c.version -eq $last) $c.version
  $data = Get-Data

  $was = Update
  $c = Until 240 { $x = Api 'config'; if ($x.version -eq $last -and $x.pid -ne $was) { $x } }
  Check 'uma versão que não abre devolve a antiga, aberta' ($c.version -eq $last) (Log | Out-String)
  Check 'com a página e a lista dela' ((Get-Item "$dir\wwwroot\index.html").Length -gt 100 -and (Test-Path "$dir\.bluescreen-files") -and -not (Test-Path "$dir\.bluescreen-lychee") -and -not (Test-Path "$new\lugar.json"))
  Check 'e os dados como estavam' ((Get-Data) -eq $data)
  Check 'em Aplicativos, a versão antiga' ((Get-ItemProperty $inno).DisplayVersion -eq $last) (Get-ItemProperty $inno).DisplayVersion
  Photo 'voltou'

  Push-Location "$w\autor"
  Git checkout -q $merge -- app/wwwroot
  Set-Content app\lychee\novidade.txt 'x'; Git add -A
  Git commit -qm 'a versao boa'; Git push -q origin HEAD:main
  Pop-Location
  $was = Update
  $c = Until 60 { $x = Api 'config'; if ($x.version -ne $last) { $x } }
  Start-Sleep 12; Photo 'em-prova'; Get-ChildItem "$dir\.bs-update", "$dir\*.*" -Force -ErrorAction SilentlyContinue | ForEach-Object { "       $($_.FullName)" }
  Check 'a versão nova abre no lugar e na porta da antiga' ($c.version -like '3.*') (Log | Out-String)
  $done = Until 40 { -not (Test-Path "$dir\.bluescreen-files") }
  Check 'e fica' ([bool]$done) (Log | Out-String)
  Check 'a antiga saiu' ($null -eq (Get-Process -Id $was -ErrorAction SilentlyContinue))
  Start-Sleep 3
  Check 'um programa só' ((Ours).Count -eq 1) ((Ours | ForEach-Object Path) -join ', ')
  Check 'os dados do antigo como estavam' ((Get-Data) -eq $data)
  Check 'em Aplicativos, a versão nova' ((Get-ItemProperty $inno).DisplayVersion -eq $c.version) (Get-ItemProperty $inno).DisplayVersion
  $sh = New-Object -ComObject WScript.Shell
  foreach ($l in 'Programs', 'Desktop') { $at = Join-Path ([Environment]::GetFolderPath($l)) 'BlueScreen.lnk'; Check "o atalho em $l" ($sh.CreateShortcut($at).TargetPath -eq $exe) $sh.CreateShortcut($at).TargetPath }
  Photo 'chegou'
  $m = Api 'mudanca'
  Check 'oferece trazer os dados' ($m.gone -and ($m.items | Where-Object key -eq 'flows')) ($m | ConvertTo-Json -Depth 4 -Compress)
  Api 'mudanca' '{"bring":"flows","anyway":true}' | Out-Null
  Check 'o fluxo ligado continua ligado' ((Get-Content -Raw "$new\automation.json" | ConvertFrom-Json).flows[0].active)

  # daqui em diante ela mesma se atualiza pelo repositório
  $u = Api 'update/check?fresh=1'
  Check 'segue o repositório de onde foi compilada' ($u.available -and $u.mode -eq 'source' -and $u.behind -eq 0) ($u | ConvertTo-Json -Compress)
  Push-Location "$w\autor"
  Set-Content app\lychee\origem\defeito.lych 'fn {'; Git add -A; Git commit -qm 'nao compila'; Git push -q origin HEAD:main
  Pop-Location
  Api 'update/check?fresh=1' | Out-Null; Api 'update/apply' '{}' | Out-Null
  $s = Until 300 { $x = Api 'update/status'; if (-not $x.running) { $x } }
  Check 'o que não compila é dito' ($s.error -like 'A compila*') ($s | ConvertTo-Json -Compress)
  $u = Api 'update/check?fresh=1'
  Check 'e continua por instalar' ($u.behind -eq 1 -and -not (Test-Path "$dir\.bs-update\obra")) ($u | ConvertTo-Json -Compress)
  Push-Location "$w\autor"
  Git rm -q app/lychee/origem/defeito.lych; Git commit -qm 'compila de novo'; Git push -q origin HEAD:main
  $tip = (& git.exe rev-parse HEAD).Trim()
  Pop-Location
  $was = Update
  $c = Until 120 { $x = Api 'config'; if ($x.pid -ne $was) { $x } }
  Check 'a compilada entra' ($c -and (Get-Content "$dir\compilado.txt") -eq $tip) (Log | Out-String)
  Check 'e está em dia' ([bool](Until 60 { (Api 'update/check?fresh=1').behind -eq 0 }))
  Photo 'compilada'


  & $exe --quit | Out-Null
  Check 'sai' ([bool](Until 20 { (Ours).Count -eq 0 }))
  Start-Process $exe $key
  Check 'abre de novo na mesma porta' ([bool](Until 40 { (Api 'config').version -eq $c.version })) (Log | Out-String)
  & $exe --quit | Out-Null; Until 20 { (Ours).Count -eq 0 } | Out-Null
  Start-Process "$dir\unins000.exe" '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait
  Start-Sleep 5
  $left = @(Get-ChildItem $dir -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object Name)
  Check 'desinstala' (-not (Test-Path $exe) -and -not (Test-Path 'HKCU:\Software\Classes\BlueScreen.Planilha') -and -not (Test-Path $inno)) ($left -join ', ')
  Check 'sem sobras do programa' (@($left | Where-Object { $_ -notin 'source.txt', 'local-build.txt' }).Count -eq 0) ($left -join ', ')
  Check 'e os dados ficam' ((Get-Data) -eq $data -and (Test-Path "$new\automation.json"))
} catch { $script:bad++; "FALHOU $_"; $_.ScriptStackTrace; Log; Photo 'erro' } finally {
  Ours | ForEach-Object { & taskkill /F /T /PID $_.Id 2>&1 | Out-Null }
}
exit [int]($script:bad -gt 0)
