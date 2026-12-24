$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$src = $null; $dst = $null
try { $src = [System.Drawing.Image]::FromFile($env:BS_IN) }
catch { [Console]::Error.WriteLine('o arquivo não é uma imagem que o Windows abra (use png, jpg, bmp, gif ou tif)'); exit 1 }
try {
  $w = [int]$env:BS_W; $h = [int]$env:BS_H
  switch ($env:BS_OP) {
    'info' { Write-Output ('{"width":' + $src.Width + ',"height":' + $src.Height + '}'); return }
    'resize' {
      if ($w -le 0 -and $h -le 0) { throw 'informe a largura ou a altura' }
      if ($w -le 0) { $w = [int][math]::Max(1, [math]::Round($src.Width * $h / $src.Height)) }
      if ($h -le 0) { $h = [int][math]::Max(1, [math]::Round($src.Height * $w / $src.Width)) }
      $dst = New-Object System.Drawing.Bitmap $w, $h
      $g = [System.Drawing.Graphics]::FromImage($dst)
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $g.DrawImage($src, 0, 0, $w, $h); $g.Dispose()
    }
    'crop' {
      $x = [int]$env:BS_X; $y = [int]$env:BS_Y
      $w = [math]::Min($w, $src.Width - $x); $h = [math]::Min($h, $src.Height - $y)
      if ($w -le 0 -or $h -le 0) { throw ('o recorte ficou fora da imagem, que tem ' + $src.Width + ' x ' + $src.Height) }
      $dst = New-Object System.Drawing.Bitmap $w, $h
      $g = [System.Drawing.Graphics]::FromImage($dst)
      $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), (New-Object System.Drawing.Rectangle $x, $y, $w, $h), [System.Drawing.GraphicsUnit]::Pixel); $g.Dispose()
    }
    'rotate' { $dst = New-Object System.Drawing.Bitmap $src; $dst.RotateFlip([System.Drawing.RotateFlipType]$env:BS_TURN) }
    default { $dst = New-Object System.Drawing.Bitmap $src }
  }
  $src.Dispose(); $src = $null
  $ext = [IO.Path]::GetExtension($env:BS_OUT).ToLower()
  if ($ext -eq '.jpg' -or $ext -eq '.jpeg') {
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$env:BS_Q)
    $dst.Save($env:BS_OUT, $codec, $ep)
  } else {
    $fmt = @{ '.png' = 'Png'; '.bmp' = 'Bmp'; '.gif' = 'Gif'; '.tif' = 'Tiff'; '.tiff' = 'Tiff' }[$ext]
    if (-not $fmt) { throw ('formato de imagem sem suporte: ' + $ext + ' (use png, jpg, bmp ou gif)') }
    $dst.Save($env:BS_OUT, [System.Drawing.Imaging.ImageFormat]::$fmt)
  }
} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }
finally { if ($src) { $src.Dispose() }; if ($dst) { $dst.Dispose() } }
