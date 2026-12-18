@echo off
cd /d "%~dp0"
title Chaos Race 3D V5.0 - Multiplayer Server
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -c "import aiohttp" 2>nul || py -3 -m pip install -r requirements.txt
  py -3 server.py
) else (
  python -c "import aiohttp" 2>nul || python -m pip install -r requirements.txt
  python server.py
)
echo.
pause
