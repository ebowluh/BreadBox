@echo off
title BreadBox Studio Server
cd /d "%~dp0"

echo Starting BreadBox Studio...
py server.py --open 2>nul
if errorlevel 1 (
    python server.py --open
)
pause