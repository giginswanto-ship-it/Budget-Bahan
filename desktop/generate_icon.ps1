Add-Type -AssemblyName System.Drawing

function New-BudgetBitmap {
    param([int]$Size)

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([System.Drawing.Color]::Transparent)

    $pad = [int]([Math]::Max(1, $Size * 0.05))
    $rect = New-Object System.Drawing.Rectangle($pad, $pad, ($Size - 2 * $pad), ($Size - 2 * $pad))
    $radius = [int]([Math]::Max(4, $Size * 0.18))

    # Rounded square path
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $radius * 2
    $path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
    $path.AddArc($rect.Right - $d, $rect.Y, $d, $d, 270, 90)
    $path.AddArc($rect.Right - $d, $rect.Bottom - $d, $d, $d, 0, 90)
    $path.AddArc($rect.X, $rect.Bottom - $d, $d, $d, 90, 90)
    $path.CloseFigure()

    # Signature crimson gradient matching app logo badge
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rect,
        [System.Drawing.Color]::FromArgb(255, 225, 29, 42),
        [System.Drawing.Color]::FromArgb(255, 165, 14, 24),
        45.0
    )
    $g.FillPath($brush, $path)

    # Subtle bottom bar accent (green / blue / white budget bars)
    $barY = [int]($Size * 0.68)
    $barH = [int]([Math]::Max(2, $Size * 0.14))
    $barW = [int]($Size * 0.16)
    $gap = [int]([Math]::Max(2, $Size * 0.05))
    $startX = [int](($Size - (3 * $barW + 2 * $gap)) / 2)

    $bGreen = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 112, 182, 62))
    $bBlue  = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 162, 248))
    $bWhite = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 255, 255, 255))

    $g.FillRectangle($bGreen, $startX, $barY, $barW, $barH)
    $g.FillRectangle($bBlue, $startX + $barW + $gap, $barY, $barW, $barH)
    $g.FillRectangle($bWhite, $startX + 2 * ($barW + $gap), $barY, $barW, $barH)

    # Bold "PB" text on top half
    $fontSize = [float]($Size * 0.34)
    $font = New-Object System.Drawing.Font("Segoe UI", $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $textRect = New-Object System.Drawing.RectangleF(0, ($Size * 0.10), $Size, ($Size * 0.56))
    $g.DrawString("PB", $font, [System.Drawing.Brushes]::White, $textRect, $sf)

    $font.Dispose(); $sf.Dispose(); $bGreen.Dispose(); $bBlue.Dispose(); $bWhite.Dispose(); $brush.Dispose(); $path.Dispose(); $g.Dispose()
    return $bmp
}

function Save-MultiSizeIco {
    param([string]$OutPath, [int[]]$Sizes)
    $images = @()
    foreach ($s in $Sizes) {
        $bmp = New-BudgetBitmap -Size $s
        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $images += ,@($s, $ms.ToArray())
        $ms.Dispose()
        $bmp.Dispose()
    }

    $fs = [System.IO.File]::Open($OutPath, [System.IO.FileMode]::Create)
    $bw = New-Object System.IO.BinaryWriter($fs)

    # ICONDIR header
    $bw.Write([UInt16]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]$images.Count)

    $offset = 6 + (16 * $images.Count)
    foreach ($item in $images) {
        $s = $item[0]
        $bytes = $item[1]
        $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
        $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
        $bw.Write([byte]0)
        $bw.Write([byte]0)
        $bw.Write([UInt16]1)
        $bw.Write([UInt16]32)
        $bw.Write([UInt32]$bytes.Length)
        $bw.Write([UInt32]$offset)
        $offset += $bytes.Length
    }
    foreach ($item in $images) {
        $bw.Write($item[1])
    }

    $bw.Flush(); $bw.Dispose(); $fs.Dispose()
}

$root = Split-Path -Parent $PSScriptRoot
$icoDesktop = Join-Path $PSScriptRoot "app.ico"
$icoPublic  = Join-Path $root "public\favicon.ico"
$pngPublic  = Join-Path $root "public\icon-192.png"

Save-MultiSizeIco -OutPath $icoDesktop -Sizes @(16, 32, 48, 64, 128, 256)
Copy-Item -Force $icoDesktop $icoPublic

$bmp192 = New-BudgetBitmap -Size 192
$bmp192.Save($pngPublic, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp192.Dispose()

Write-Host "Icons generated: app.ico, favicon.ico, icon-192.png"
