:: SETUP.bat
@echo off
setlocal EnableExtensions
title BreadBox Studio - Setup ^& Environment Check
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0_setup.ps1"
set "SETUP_EXIT=%ERRORLEVEL%"

if "%SETUP_EXIT%"=="0" (
    call "%~dp0_server.bat"
    exit /b %ERRORLEVEL%
)

if "%SETUP_EXIT%"=="2" (
    exit /b 0
)

echo.
echo Setup exited with errors (code %SETUP_EXIT%).
pause
exit /b %SETUP_EXIT%