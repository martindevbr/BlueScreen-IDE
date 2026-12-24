$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Data
  $vals = @(); if ($env:BS_VALUES) { $vals = @((ConvertFrom-Json $env:BS_VALUES) | ForEach-Object { $_ }) }
  if ($env:BS_KIND -eq 'sqlserver') {
    $b = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $b['Data Source'] = $env:BS_SERVER
    if ($env:BS_DB) { $b['Initial Catalog'] = $env:BS_DB }
    if ($env:BS_USER) { $b['User ID'] = $env:BS_USER; $b['Password'] = $env:BS_PASS } else { $b['Integrated Security'] = $true }
    $b['Connect Timeout'] = 15
    if ($env:BS_TRUST -eq '1') { $b['TrustServerCertificate'] = $true }
    $c = New-Object System.Data.SqlClient.SqlConnection $b.ConnectionString
  } else { $c = New-Object System.Data.Odbc.OdbcConnection $env:BS_CONN }
  $c.Open()
  $cmd = $c.CreateCommand(); $cmd.CommandText = $env:BS_SQL; $cmd.CommandTimeout = [int]$env:BS_TIMEOUT
  $i = 0
  foreach ($v in $vals) { $i++; $q = $cmd.CreateParameter(); $q.ParameterName = "@p$i"; if ($null -eq $v) { $q.Value = [DBNull]::Value } else { $q.Value = $v }; [void]$cmd.Parameters.Add($q) }
  $r = $cmd.ExecuteReader()
  $rows = New-Object System.Collections.ArrayList; $max = [int]$env:BS_MAX; $more = $false
  do {
    while ($r.Read()) {
      if ($rows.Count -ge $max) { $more = $true; break }
      $o = [ordered]@{}
      for ($k = 0; $k -lt $r.FieldCount; $k++) {
        $n = $r.GetName($k); if (-not $n) { $n = "col$($k + 1)" }
        $v = $r.GetValue($k)
        if ($v -is [DBNull]) { $v = $null } elseif ($v -is [datetime]) { $v = $v.ToString('yyyy-MM-ddTHH:mm:ss') } elseif ($v -is [byte[]]) { $v = [Convert]::ToBase64String($v) } elseif ($v -is [decimal]) { $v = [double]$v } elseif ($v -is [guid] -or $v -is [timespan]) { $v = [string]$v }
        $o[$n] = $v
      }
      [void]$rows.Add($o)
    }
  } while (-not $more -and $r.NextResult())
  $aff = $r.RecordsAffected; $r.Close(); $c.Close()
  $json = ConvertTo-Json ([ordered]@{ rows = @($rows); count = $rows.Count; affected = $aff; more = $more }) -Compress -Depth 6
  Write-Output ([regex]::Replace($json, '[^\x00-\x7F]', { param($m) '\u{0:x4}' -f [int][char]$m.Value }))
} catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; [Console]::Error.WriteLine($e.Message); exit 1 }
