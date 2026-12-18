@echo off
title Digi-Action v2 (React) Local Dev Server
echo ========================================================
echo Menjalankan Digi-Action v2 (React + Vite) di:
echo   http://localhost:5173/
echo ========================================================
echo.

cd /d "%~dp0web-react"

if not exist "node_modules" (
    echo [INFO] Folder node_modules belum ada, menjalankan npm install...
    call npm install
)

echo [INFO] Membuka browser http://localhost:5173/ ...
start "" "http://localhost:5173/"

call npm run dev -- --port 5173 --host

pause
