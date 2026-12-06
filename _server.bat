:: _server.bat
@echo off
setlocal EnableExtensions
title BreadBox Studio Server
cd /d "%~dp0"

set "PY_EXE="
for /f "delims=" %%I in ('py -3 -c "import sys; assert sys.version_info >= (3, 8); print(sys.executable)" 2^>nul') do (
    if exist "%%~I" set "PY_EXE=%%~I"
)
if not defined PY_EXE (
    for /f "delims=" %%I in ('python -c "import sys; assert sys.version_info >= (3, 8); print(sys.executable)" 2^>nul') do (
        if exist "%%~I" set "PY_EXE=%%~I"
    )
)
if not defined PY_EXE (
    for /d %%D in ("%LocalAppData%\Programs\Python\Python3*") do (
        if exist "%%~D\python.exe" (
            "%%~D\python.exe" -c "import sys; assert sys.version_info >= (3, 8)" >nul 2>&1
            if not errorlevel 1 set "PY_EXE=%%~D\python.exe"
        )
    )
)
if not defined PY_EXE (
    for /d %%D in ("%ProgramFiles%\Python3*") do (
        if exist "%%~D\python.exe" (
            "%%~D\python.exe" -c "import sys; assert sys.version_info >= (3, 8)" >nul 2>&1
            if not errorlevel 1 set "PY_EXE=%%~D\python.exe"
        )
    )
)

if not defined PY_EXE (
    echo [ERROR] Python 3.8+ was not found.
    echo         Run SETUP.bat first to check and install requirements.
    pause
    exit /b 1
)

echo Starting BreadBox Studio...
"%PY_EXE%" server.py --open
pause