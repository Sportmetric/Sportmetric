@echo off
title InnoMetrics Mission Control
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed.
  echo  Install the LTS version from https://nodejs.org , restart the computer, then run this file again.
  echo.
  start https://nodejs.org
  pause
  exit /b
)

if not exist node_modules\vite (
  echo.
  echo  First start: installing. This takes 1-3 minutes, please wait...
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo  *** Installation failed. Take a photo of this window and send it to Claude. ***
    echo.
    pause
    exit /b
  )
)

echo.
echo  Mission Control is starting...
echo  Keep this window open while you use it. Close it to stop the app.
echo.
start "" /min cmd /c "for /l %%i in (1,1,60) do (curl -s -o nul http://localhost:5173 && start http://localhost:5173 && exit) & timeout /t 2 >nul"
call npm run dev
echo.
echo  *** The app stopped. If you did not close it yourself, take a photo of this window and send it to Claude. ***
pause
