@echo off
title Print Material Budget Info - Laravel Server
cd /d "%~dp0"

echo ============================================================
echo   Print Material Budget Info (Laravel + SQL)
echo ============================================================
echo.

where php >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] PHP tidak ditemukan di PATH.
  pause
  exit /b 1
)

if not exist "database\database.sqlite" (
  echo Menyiapkan database SQL lokal...
  type nul > "database\database.sqlite"
  php artisan migrate --seed --force
)

echo Membuka aplikasi di browser: http://127.0.0.1:8000
echo Tekan Ctrl+C di jendela ini untuk menghentikan server.
echo.
start "" "http://127.0.0.1:8000"
php artisan serve --host=127.0.0.1 --port=8000
pause
