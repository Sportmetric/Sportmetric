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

echo.
echo  Getting ready (the first time this takes 1-3 minutes, after that a few seconds)...
echo.
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo  *** Installation failed. Take a photo of this window and send it to Claude. ***
  echo.
  pause
  exit /b
)

echo.
echo  Mission Control is starting...
echo  Keep this window open while you use it. Close it to stop the app.
echo.
if /i not "%~1"=="background" start "" /min cmd /c "for /l %%i in (1,1,60) do (curl -s -o nul http://localhost:5173 && start http://localhost:5173 && exit) & timeout /t 2 >nul"
call npm run dev
echo.
echo  *** The app stopped. If you did not close it yourself, take a photo of this window and send it to Claude. ***
pause
