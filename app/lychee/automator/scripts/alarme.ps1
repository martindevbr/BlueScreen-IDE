$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
# janela que aparece sem tirar o foco de onde a pessoa está digitando
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition 'using System.Windows.Forms; public class BsAlarmForm : Form { protected override bool ShowWithoutActivation { get { return true; } } protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x08000008; return p; } } }'
$c = $env:BS_ALARM | ConvertFrom-Json
$col = { param($h) [System.Drawing.ColorTranslator]::FromHtml($h) }
$dark = $c.theme -ne 'light'
$bg = & $col $(if ($dark) { '#1C1F26' } else { '#FFFFFF' }); $fg = & $col $(if ($dark) { '#F2F4F8' } else { '#16181D' }); $muted = & $col $(if ($dark) { '#B4BAC6' } else { '#4A5160' })
$accent = & $col $c.color
$W = [int]$c.width; $pad = 16; $bar = 6
$f = New-Object BsAlarmForm
$f.FormBorderStyle = 'None'; $f.TopMost = $true; $f.ShowInTaskbar = $false; $f.StartPosition = 'Manual'; $f.BackColor = $accent; $f.Opacity = [double]$c.opacity / 100; $f.Padding = New-Object System.Windows.Forms.Padding 2
$body = New-Object System.Windows.Forms.Panel; $body.Dock = 'Fill'; $body.BackColor = $bg; $f.Controls.Add($body)
$stripe = New-Object System.Windows.Forms.Panel; $stripe.BackColor = $accent; $stripe.SetBounds(0, 0, $bar, 2000); $body.Controls.Add($stripe)
$inner = $W - 4 - $bar - $pad * 2
$t = New-Object System.Windows.Forms.Label; $t.Text = $c.title; $t.ForeColor = $fg; $t.Font = New-Object System.Drawing.Font('Segoe UI Semibold', 11.5); $t.AutoSize = $true; $t.MaximumSize = New-Object System.Drawing.Size $inner, 0; $t.Location = New-Object System.Drawing.Point ($bar + $pad), 14; $t.UseMnemonic = $false; $body.Controls.Add($t)
$y = $t.Bottom + 6
if ($c.message) {
  $m = New-Object System.Windows.Forms.Label; $m.Text = $c.message; $m.ForeColor = $muted; $m.Font = New-Object System.Drawing.Font('Segoe UI', 9.75); $m.AutoSize = $true; $m.MaximumSize = New-Object System.Drawing.Size $inner, 420; $m.Location = New-Object System.Drawing.Point ($bar + $pad), $y; $m.UseMnemonic = $false; $body.Controls.Add($m)
  $y = $m.Bottom + 6
}
$script:closed = 'timeout'
$x = $W - 4 - $pad
# o botão principal fica na ponta direita; o segundo, à esquerda dele
foreach ($name in @($c.button, $c.button2)) {
  if (-not $name) { continue }
  $b = New-Object System.Windows.Forms.Button; $b.Text = $name; $b.FlatStyle = 'Flat'; $b.AutoSize = $true; $b.AutoSizeMode = 'GrowAndShrink'; $b.Padding = New-Object System.Windows.Forms.Padding 10, 3, 10, 3; $b.Font = New-Object System.Drawing.Font('Segoe UI', 9.25); $b.UseMnemonic = $false; $b.Cursor = 'Hand'
  if ($name -eq $c.button) { $b.BackColor = $accent; $b.ForeColor = [System.Drawing.Color]::White; $b.FlatAppearance.BorderSize = 0 } else { $b.BackColor = $bg; $b.ForeColor = $fg; $b.FlatAppearance.BorderColor = $muted }
  $body.Controls.Add($b); $x -= $b.PreferredSize.Width; $b.Location = New-Object System.Drawing.Point $x, ($y + 8); $x -= 8
  $b.Tag = $name; $b.Add_Click({ $script:closed = $this.Tag; $f.Close() })
  $bottom = $b.Bottom
}
$H = $(if ($bottom) { $bottom + 14 } else { $y + 12 }) + 4
$f.Size = New-Object System.Drawing.Size $W, $H
$gap = 16
# pilha: cada alarme aberto deixa um arquivo com canto, tamanho e hora; todos calculam a mesma fila,
# então um alarme novo entra por cima dos que já estão no canto e a pilha se ajeita quando um fecha
$slots = Join-Path ([IO.Path]::GetTempPath()) 'bluescreen-alarmes'; [void][IO.Directory]::CreateDirectory($slots)
$me = Join-Path $slots ($PID.ToString() + '.txt')
[IO.File]::WriteAllText($me, ($c.position, $W, $H, [DateTime]::UtcNow.Ticks -join '|'))
$place = {
  $wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
  $all = @()
  foreach ($file in [IO.Directory]::GetFiles($slots, '*.txt')) {
    try {
      $id = [int][IO.Path]::GetFileNameWithoutExtension($file)
      if ($id -ne $PID) {
        # alarme que morreu sem se despedir: o lugar dele volta para a fila
        $alive = $false; try { $alive = [Diagnostics.Process]::GetProcessById($id).ProcessName -match '^(powershell|pwsh)' } catch { }
        if (-not $alive) { [IO.File]::Delete($file); continue }
      }
      $s = [IO.File]::ReadAllText($file).Split('|'); if ($s.Count -lt 4 -or $s[0] -ne $c.position) { continue }
      $all += [pscustomobject]@{ id = $id; w = [int]$s[1]; h = [int]$s[2]; t = [long]$s[3]; col = 0; x = 0; y = 0 }
    } catch { }
  }
  # a fila enche uma coluna; quando não cabe mais na altura da tela, abre outra ao lado
  $room = $wa.Height - $gap * 2; $col = 0; $ox = 0; $oy = 0; $cw = 0; $tall = @{}; $mine = $null
  foreach ($a in ($all | Sort-Object t, id)) {
    if ($oy -gt 0 -and $oy + $a.h -gt $room) { $col++; $ox += $cw + $gap; $oy = 0; $cw = 0 }
    $a.col = $col; $a.x = $ox; $a.y = $oy; $tall[$col] = $oy + $a.h
    $oy += $a.h + $gap; if ($a.w -gt $cw) { $cw = $a.w }
    if ($a.id -eq $PID) { $mine = $a }
  }
  if (-not $mine) { $mine = [pscustomobject]@{ col = 0; x = 0; y = 0 }; $tall[0] = $H }
  $px = $(if ($c.position -in 'bl', 'tl') { $wa.Left + $gap + $mine.x } elseif ($c.position -eq 'center') { $wa.Left + ($wa.Width - $W) / 2 + $mine.x } else { $wa.Right - $W - $gap - $mine.x })
  $py = $(if ($c.position -in 'tr', 'tl') { $wa.Top + $gap + $mine.y } elseif ($c.position -eq 'center') { $wa.Top + ($wa.Height - $tall[$mine.col]) / 2 + $mine.y } else { $wa.Bottom - $H - $gap - $mine.y })
  # nunca para fora da tela, mesmo com alarmes demais
  $px = [Math]::Max($wa.Left, [Math]::Min($wa.Right - $W, $px)); $py = [Math]::Max($wa.Top, [Math]::Min($wa.Bottom - $H, $py))
  New-Object System.Drawing.Point ([int]$px), ([int]$py)
}
$script:goal = & $place
$f.Location = $script:goal
$look = New-Object System.Windows.Forms.Timer; $look.Interval = 250; $look.Add_Tick({ try { $script:goal = & $place } catch { } }); $look.Start()
# desliza até o lugar novo em vez de pular
$ease = { param($from, $to) $d = $to - $from; if ([Math]::Abs($d) -le 2) { $to } else { $from + [int][Math]::Round($d * 0.3) } }
$slide = New-Object System.Windows.Forms.Timer; $slide.Interval = 15; $slide.Add_Tick({ try { $at = $f.Location; if ($at -ne $script:goal) { $f.Location = New-Object System.Drawing.Point (& $ease $at.X $script:goal.X), (& $ease $at.Y $script:goal.Y) } } catch { } }); $slide.Start()
$player = $null
if ($c.sound_path) { try { $player = New-Object System.Media.SoundPlayer $c.sound_path; if ($c.repeat -eq 'loop') { $player.PlayLooping() } else { $player.Play() } } catch { $player = $null } }
if ([int]$c.seconds -gt 0) { $end = New-Object System.Windows.Forms.Timer; $end.Interval = [int]$c.seconds * 1000; $end.Add_Tick({ $end.Stop(); $f.Close() }); $end.Start() }
if ($c.blink -eq 'yes') { $script:on = $true; $bl = New-Object System.Windows.Forms.Timer; $bl.Interval = 550; $bl.Add_Tick({ $script:on = -not $script:on; $f.BackColor = $(if ($script:on) { $accent } else { $bg }) }); $bl.Start() }
[System.Windows.Forms.Application]::Run($f)
try { [IO.File]::Delete($me) } catch { }
if ($player) { $player.Stop() }
Write-Output (@{ closed = $script:closed } | ConvertTo-Json -Compress)
