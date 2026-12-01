@echo off
title InnoMetrics Mission Control - autostart
cd /d "%~dp0"
echo.
echo  This makes Mission Control start by itself every time you turn on the computer,
echo  so the crew can work and send you Telegram messages while you sleep.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\InnoMetrics Mission Control.lnk'); $s.TargetPath='%~dp0START-WINDOWS.bat'; $s.Arguments='background'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Save()"
if errorlevel 1 (
  echo  *** Could not create the shortcut. Take a photo of this window and send it to Claude. ***
  pause
  exit /b
)
echo  Done: Mission Control will start (minimised) when you log in.
echo.
echo  The computer must stay ON for the crew to work at night.
set /p AWAKE= Keep the computer awake while it is plugged in? (Y/N) 
if /i "%AWAKE%"=="Y" (
  powercfg /change standby-timeout-ac 0
  powercfg /change hibernate-timeout-ac 0
  echo  OK: when plugged in, the computer no longer goes to sleep. The screen can still turn off.
)
echo.
echo  To undo all this, run REMOVE-AUTOSTART-WINDOWS.bat
echo.
pause
