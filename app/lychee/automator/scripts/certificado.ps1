$ErrorActionPreference = 'Stop'
try {
  $c = New-Object Net.Sockets.TcpClient
  $c.ReceiveTimeout = 10000; $c.SendTimeout = 10000
  $c.Connect($env:BS_HOST, [int]$env:BS_PORT)
  $s = New-Object Net.Security.SslStream($c.GetStream(), $false, ([Net.Security.RemoteCertificateValidationCallback] { $true }))
  $s.AuthenticateAsClient($env:BS_HOST)
  $x = New-Object Security.Cryptography.X509Certificates.X509Certificate2 $s.RemoteCertificate
  $o = [ordered]@{ host = $env:BS_HOST; expires = $x.NotAfter.ToString('yyyy-MM-dd'); days = [int][math]::Floor(($x.NotAfter - (Get-Date)).TotalDays); issuer = $x.Issuer; subject = $x.Subject; protocol = [string]$s.SslProtocol }
  $c.Close()
  Write-Output ($o | ConvertTo-Json -Compress)
} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }
