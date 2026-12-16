@echo off
cd /d "%~dp0"
title Chaos Race 3D - Multiplayer Server
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py
) else (
  python server.py
)
echo.
pause
