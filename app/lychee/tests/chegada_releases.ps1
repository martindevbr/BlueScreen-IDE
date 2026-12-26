# A chegada pelo outro caminho do BlueScreen em Rust: as versões publicadas (GitHub Releases). O endereço está dentro dele, e
# por isso esta máquina passa a achar que api.github.com é ela mesma: arquivo hosts, um certificado de mentira e um
# servidor em Node. Só roda numa máquina do GitHub, que é jogada fora; o hosts e o certificado são desfeitos no fim.
#   chegada_releases.ps1 <lychee.exe>
param([string]$ly)
. "$PSScriptRoot\chegada_apoio.ps1"
$hosts = "$env:SystemRoot\System32\drivers\etc\hosts"; $was_hosts = [IO.File]::ReadAllText($hosts)
$cert = $null; $server = $null
$tools = Join-Path $PSScriptRoot '..\ferramentas'

function Publish([string]$version, [string]$folder) {
  $name = "BlueScreen-$version-windows-x64.zip"
  & $ly run "$tools\compactar.lych" $folder "$w\$name"; if ($LASTEXITCODE) { throw 'compactar' }
  $sum = (Get-FileHash "$w\$name").Hash.ToLower()
  $a = @{ name = $name; size = (Get-Item "$w\$name").Length; digest = "sha256:$sum"; browser_download_url = "https://api.github.com/baixar/$name" }
  @{ tag_name = "v$version"; body = "- Uma novidade (abc1234)"; published_at = '2026-12-25T00:00:00Z'; assets = @($a) } | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8NoBOM "$w\ultima.json"
}

try {
  Install-Old
  & "$PSScriptRoot\..\montar.ps1" -Lychee $ly -Pacote -SoPasta -Versao 3.0.1 -Saida "$w\pacote"
  $good = "$w\pacote\BlueScreen"; $broken = "$w\quebrada"
  # o que a esteira publica não tem compilado.txt, que é de quem compila no próprio PC
  Remove-Item -LiteralPath "$good\compilado.txt" -ErrorAction SilentlyContinue
  Copy-Item -Recurse $good $broken
  Set-Content "$broken\wwwroot\juntos.js" ')))'

  $cert = New-SelfSignedCertificate -DnsName 'api.github.com' -CertStoreLocation Cert:\LocalMachine\My
  Export-PfxCertificate -Cert $cert -FilePath "$w\c.pfx" -Password (ConvertTo-SecureString 'prova' -AsPlainText -Force) -CryptoAlgorithmOption AES256_SHA256 | Out-Null
  Export-Certificate -Cert $cert -FilePath "$w\c.cer" | Out-Null
  Import-Certificate "$w\c.cer" -CertStoreLocation Cert:\LocalMachine\Root | Out-Null
  $server = Start-Process node "`"$PSScriptRoot\chegada_releases.mjs`"", "`"$w`"" -NoNewWindow -PassThru
  [IO.File]::AppendAllText($hosts, "`r`n127.0.0.1 api.github.com`r`n")

  Publish '3.0.0' $broken
  ipconfig /flushdns | Out-Null
  # o curl do Windows usa a mesma conferência de certificados que o programa antigo
  $seen = Until 20 { & "$env:SystemRoot\System32\curl.exe" -s --ssl-no-revoke https://api.github.com/repos/martindevbr/BlueScreen-IDE/releases/latest | Select-String 'v3.0.0' }
  if (-not $seen) { "servidor vivo: $(-not $server.HasExited)"; & "$env:SystemRoot\System32\curl.exe" -sv https://api.github.com/ 2>&1 | Out-String; throw 'o servidor de mentira não responde' }
  Start-Old
  $c = Until 60 { Api 'config' }
  Check 'o antigo abre' ($c.version -eq $last) $c.version
  $data = Get-Data
  $o = Api 'update/check?fresh=1'
  Check 'vê a versão publicada' ($o.mode -eq 'release' -and $o.behind -eq 1 -and $o.remoteVersion -eq '3.0.0') ($o | ConvertTo-Json -Compress)
  $was = Update
  $c = Until 240 { $x = Api 'config'; if ($x.version -eq $last -and $x.pid -ne $was) { $x } }
  Check 'uma versão que não abre devolve a antiga, aberta' ($c.version -eq $last) (Log | Out-String)
  Check 'com a lista dela' ((Test-Path "$dir\.bluescreen-files") -and -not (Test-Path "$dir\.bluescreen-lychee"))
  Check 'e os dados como estavam' ((Get-Data) -eq $data)
  Check 'em Aplicativos, a versão antiga' ((Get-ItemProperty $inno).DisplayVersion -eq $last) (Get-ItemProperty $inno).DisplayVersion

  Publish '3.0.1' $good
  $was = Update
  $c = Until 60 { $x = Api 'config'; if ($x.version -ne $last) { $x } }
  Check 'a versão nova abre no lugar e na porta da antiga' ($c.version -eq '3.0.1') (Log | Out-String)
  Check 'e fica' ([bool](Until 60 { -not (Test-Path "$dir\.bluescreen-files") })) (Log | Out-String)
  Start-Sleep 3; Photo 'releases'
  Check 'a antiga saiu, e há um programa só' ($null -eq (Get-Process -Id $was -ErrorAction SilentlyContinue) -and (Ours).Count -eq 1) ((Ours | ForEach-Object Path) -join ', ')
  Check 'os dados do antigo como estavam' ((Get-Data) -eq $data)
  Check 'em Aplicativos, a versão nova' ((Get-ItemProperty $inno).DisplayVersion -eq '3.0.1') (Get-ItemProperty $inno).DisplayVersion
  $u = Api 'update/check?fresh=1'
  Check 'sem chave de quem publica, a nova não oferece nada' (-not $u.available) ($u | ConvertTo-Json -Compress)
  & $exe --quit | Out-Null
  Check 'sai' ([bool](Until 20 { (Ours).Count -eq 0 }))
} catch { $script:bad++; "FALHOU $_"; $_.ScriptStackTrace; Log; Photo 'releases-erro' } finally {
  Ours | ForEach-Object { & taskkill /F /T /PID $_.Id 2>&1 | Out-Null }
  if ($server) { Stop-Process -Id $server.Id -ErrorAction SilentlyContinue }
  [IO.File]::WriteAllText($hosts, $was_hosts)
  if ($cert) { Remove-Item -LiteralPath "Cert:\LocalMachine\Root\$($cert.Thumbprint)", "Cert:\LocalMachine\My\$($cert.Thumbprint)" -ErrorAction SilentlyContinue }
}
exit [int]($script:bad -gt 0)
