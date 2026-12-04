@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Git is not installed or not in PATH.
    echo Install Git for Windows from https://git-scm.com/download/win
    pause
    exit /b 1
)

if not exist ".git" (
    echo [ERROR] This folder is not linked to a Git repository yet.
    echo Run the one-time setup commands first:
    echo   git init
    echo   git branch -M main
    echo   git remote add origin https://github.com/ebowluh/BreadBox.git
    pause
    exit /b 1
)

echo Staging all changes...
git add -A

git diff --cached --quiet
if errorlevel 1 (
    for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'"') do set "STAMP=%%i"
    echo Committing: Backup !STAMP!
    git commit -m "Backup !STAMP!"
    if errorlevel 1 (
        echo [ERROR] Commit failed.
        pause
        exit /b 1
    )
) else (
    echo No new file changes to commit. Checking for unpushed commits...
)

echo Pushing to GitHub...
git push -u origin HEAD
if errorlevel 1 (
    echo.
    echo [ERROR] Push failed. Check your internet connection, login, or remote URL.
    pause
    exit /b 1
)

echo.
echo [DONE] Successfully pushed to GitHub!
pause