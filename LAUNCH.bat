@echo off
title DeckForge Studio Server
cd /d "%~dp0"

echo Starting DeckForge Studio on http://localhost:8123 ...
start "" "http://localhost:8123"

py server.py 2>nul
if errorlevel 1 (
    python server.py
)
pause