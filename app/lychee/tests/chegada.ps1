# A chegada pela atualização do BlueScreen em Rust, com o instalador publicado dele e o atualizador dele. Mexe na conta
# inteira (instala, usa a porta 4747 e ~/.bluescreen): só roda numa máquina do GitHub.
# Aqui o Rust se atualiza pelo repositório; pelas versões publicadas é chegada_releases.ps1.
. "$PSScriptRoot\chegada_apoio.ps1"

try {
  Install-Old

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

  Start-Old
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
