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
    echo Run these one-time commands first:
    echo   git init
    echo   git branch -M main
    echo   git remote add origin https://ebowluh@github.com/ebowluh/BreadBox.git
    pause
    exit /b 1
)

echo Staging all changes...
git add -A

git diff --cached --quiet
if errorlevel 1 (
    set "NEW_VER="
    for /f "delims=" %%i in ('powershell -NoProfile -Command "$f='src/core/settings.js'; if(Test-Path $f){ $c=[IO.File]::ReadAllText($f); $m=[regex]::Match($c,'APP_VERSION\s*=\s*\x27([^\x27]+)\x27'); if($m.Success){ $v=$m.Groups[1].Value; $tags=@(git tag -l); if($tags -contains ('v'+$v)){ $p=$v.Split('.'); if($p.Count -ge 3){ do{ $p[2]=([int]$p[2])+1; $v=($p -join '.') }while($tags -contains ('v'+$v)); $c=[regex]::Replace($c,'(APP_VERSION\s*=\s*\x27)([^\x27]+)(\x27)',('${1}'+$v+'${3}'),1); [IO.File]::WriteAllText($f,$c,(New-Object Text.UTF8Encoding($false))) } }; Write-Output $v } }"') do set "NEW_VER=%%i"

    git add -A
    for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'"') do set "STAMP=%%i"

    if defined NEW_VER (
        echo Committing: v!NEW_VER! - Backup !STAMP!
        git commit -m "v!NEW_VER! - Backup !STAMP!"
        if errorlevel 1 (
            echo [ERROR] Commit failed.
            pause
            exit /b 1
        )
        git tag "v!NEW_VER!" 2>nul
    ) else (
        echo Committing: Backup !STAMP!
        git commit -m "Backup !STAMP!"
        if errorlevel 1 (
            echo [ERROR] Commit failed.
            pause
            exit /b 1
        )
    )
) else (
    echo No new file changes to commit. Checking for unpushed commits/tags...
)

echo Pushing to GitHub...
git push -u origin HEAD --tags
if errorlevel 1 (
    echo.
    echo [ERROR] Push failed. Check your internet connection, login, or remote URL.
    pause
    exit /b 1
)

echo.
echo [DONE] Successfully pushed to GitHub!
pause