@echo off
cd /d "%~dp0\.."
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Print Material Budget Info.lnk'); $s.TargetPath=(Join-Path (Get-Location) 'PrintBudgetApp.exe'); $s.WorkingDirectory=(Get-Location).Path; $s.IconLocation=(Join-Path (Get-Location) 'desktop\app.ico'); $s.Description='Aplikasi Kontrol Budget Pembelian Bahan Print'; $s.Save(); Write-Host 'Shortcut berhasil dibuat di Desktop Windows!'"
pause
