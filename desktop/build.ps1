$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "1. Membuat ikon aplikasi..."
& (Join-Path $PSScriptRoot "generate_icon.ps1")

$csc = Get-ChildItem -Path "C:\Windows\Microsoft.NET\Framework64" -Filter "csc.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -Last 1 -ExpandProperty FullName
if (-not $csc) {
    throw "Compiler C# (csc.exe) tidak ditemukan di .NET Framework."
}

$outExe = Join-Path $root "PrintBudgetApp.exe"
$srcCs  = Join-Path $PSScriptRoot "PrintBudgetApp.cs"
$ico    = Join-Path $PSScriptRoot "app.ico"

Write-Host "2. Mengompilasi PrintBudgetApp.exe..."
& $csc `
    /nologo `
    /target:winexe `
    /optimize+ `
    /out:$outExe `
    /win32icon:$ico `
    /r:System.dll `
    /r:System.Drawing.dll `
    /r:System.Windows.Forms.dll `
    $srcCs

if ($LASTEXITCODE -ne 0) {
    throw "Kompilasi gagal dengan kode $LASTEXITCODE"
}

Write-Host "SUKSES! Aplikasi Desktop berhasil dibuat: $outExe"
