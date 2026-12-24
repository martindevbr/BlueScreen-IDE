$ErrorActionPreference = 'Stop'
$os = Get-CimInstance Win32_OperatingSystem
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
$disks = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object { [ordered]@{ drive = $_.DeviceID; free_gb = [math]::Round($_.FreeSpace / 1GB, 1); total_gb = [math]::Round($_.Size / 1GB, 1); used_percent = if ($_.Size) { [int][math]::Round(100 - 100 * $_.FreeSpace / $_.Size) } else { 0 } } })
$o = [ordered]@{ cpu_percent = [int]$cpu; memory_percent = [int][math]::Round(100 - 100 * $os.FreePhysicalMemory / $os.TotalVisibleMemorySize); memory_free_gb = [math]::Round($os.FreePhysicalMemory / 1MB, 1); memory_total_gb = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1); disks = $disks; uptime_hours = [int]((Get-Date) - $os.LastBootUpTime).TotalHours }
Write-Output ($o | ConvertTo-Json -Compress -Depth 4)
