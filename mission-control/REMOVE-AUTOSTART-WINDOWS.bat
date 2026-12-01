@echo off
title InnoMetrics Mission Control - remove autostart
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\InnoMetrics Mission Control.lnk" 2>nul
echo.
echo  Mission Control will no longer start by itself.
echo  (Sleep settings: Settings - System - Power - Screen and sleep.)
echo.
pause
