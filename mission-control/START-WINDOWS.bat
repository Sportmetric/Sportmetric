@echo off
title InnoMetrics Mission Control
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again.
  echo.
  start https://nodejs.org
  pause
  exit /b
)
if not exist node_modules (
  echo  First start: installing, this takes 1-2 minutes...
  call npm install
)
echo.
echo  Mission Control is starting. Keep this window open while you use it.
echo  To stop it, close this window.
echo.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:5173"
call npm run dev
pause
