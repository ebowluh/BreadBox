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

set "BB_NOTES_FILE=%TEMP%\breadbox_release_notes.txt"
if exist "%BB_NOTES_FILE%" del /q "%BB_NOTES_FILE%" >nul 2>nul

echo Staging all changes...
git add -A

set "NEW_VER="
set "REL_TITLE=BreadBox"

git diff --cached --quiet
if errorlevel 1 (
    for /f "delims=" %%i in ('powershell -NoProfile -Command "$f='src/core/settings.js'; if(Test-Path $f){ $c=[IO.File]::ReadAllText($f); $m=[regex]::Match($c,'APP_VERSION\s*=\s*\x27([^\x27]+)\x27'); if($m.Success){ $v=$m.Groups[1].Value; $tags=@(git tag -l); if($tags -contains ('v'+$v)){ $p=$v.Split('.'); if($p.Count -ge 3){ do{ $p[2]=([int]$p[2])+1; $v=($p -join '.') }while($tags -contains ('v'+$v)); $c=[regex]::Replace($c,'(APP_VERSION\s*=\s*\x27)([^\x27]+)(\x27)',('${1}'+$v+'${3}'),1); [IO.File]::WriteAllText($f,$c,(New-Object Text.UTF8Encoding($false))) } }; Write-Output $v } }"') do set "NEW_VER=%%i"

    git add -A
    for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'"') do set "STAMP=%%i"

    echo.
    if defined NEW_VER echo Next version tag: v!NEW_VER!
    set "USER_TITLE="
    set /p "USER_TITLE=Release title [BreadBox]: "
    if defined USER_TITLE set "REL_TITLE=!USER_TITLE!"

    set "ADD_DESC="
    set /p "ADD_DESC=Add release description / patch notes? (y/N): "
    if /i "!ADD_DESC!"=="y" goto :collect_notes
    if /i "!ADD_DESC!"=="yes" goto :collect_notes
    goto :commit_now

:collect_notes
    echo.
    powershell -NoProfile -Command "$lines=@(); Write-Host 'Enter patch notes / description (press Enter on an empty line when finished):'; while($true){ $l=Read-Host; if([string]::IsNullOrEmpty($l)){break}; $lines+=$l }; if($lines.Count -gt 0){ [IO.File]::WriteAllText($env:BB_NOTES_FILE, ($lines -join [Environment]::NewLine), (New-Object Text.UTF8Encoding($false))) }"

:commit_now
    echo.
    if defined NEW_VER (
        echo Committing: v!NEW_VER! - !REL_TITLE! (!STAMP!^)
        git commit -m "v!NEW_VER! - !REL_TITLE! (!STAMP!)"
        if errorlevel 1 (
            echo [ERROR] Commit failed.
            if exist "%BB_NOTES_FILE%" del /q "%BB_NOTES_FILE%" >nul 2>nul
            pause
            exit /b 1
        )
        git tag "v!NEW_VER!" 2>nul
    ) else (
        echo Committing: !REL_TITLE! (!STAMP!^)
        git commit -m "!REL_TITLE! (!STAMP!)"
        if errorlevel 1 (
            echo [ERROR] Commit failed.
            if exist "%BB_NOTES_FILE%" del /q "%BB_NOTES_FILE%" >nul 2>nul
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
    if exist "%BB_NOTES_FILE%" del /q "%BB_NOTES_FILE%" >nul 2>nul
    pause
    exit /b 1
)

if defined NEW_VER (
    echo Publishing GitHub Release v!NEW_VER!...
    powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $ErrorActionPreference='SilentlyContinue'; $repo='ebowluh/BreadBox'; $remote=(git remote get-url origin) -join ''; if($remote -match 'github\.com[:/]([^/]+/[^/.]+?)(?:\.git)?$'){$repo=$matches[1]}; $owner=$repo.Split('/')[0]; $tag='v'+$env:NEW_VER; $title=$env:REL_TITLE; if([string]::IsNullOrWhiteSpace($title)){$title='BreadBox'}; $body=''; if($env:BB_NOTES_FILE -and (Test-Path $env:BB_NOTES_FILE)){$body=[IO.File]::ReadAllText($env:BB_NOTES_FILE)}; $ErrorActionPreference='Stop'; $psi=New-Object System.Diagnostics.ProcessStartInfo; $psi.FileName='git'; $psi.Arguments='credential fill'; $psi.RedirectStandardInput=$true; $psi.RedirectStandardOutput=$true; $psi.UseShellExecute=$false; $p=[System.Diagnostics.Process]::Start($psi); $p.StandardInput.Write('protocol=https'+[char]10+'host=github.com'+[char]10+'username='+$owner+[char]10+[char]10); $p.StandardInput.Close(); $out=$p.StandardOutput.ReadToEnd(); $p.WaitForExit(); $token=''; if($out -match 'password=([^\r\n]+)'){$token=$matches[1].Trim()}; if(-not $token){ Write-Host '[WARN] Push succeeded, but no GitHub token was found to auto-create the Release.'; exit 0 }; $headers=@{ Authorization=('Bearer '+$token); Accept='application/vnd.github+json'; 'User-Agent'='BreadBox-Release' }; $payload=@{ tag_name=$tag; name=$title; body=$body; draft=$false; prerelease=$false }; $jsonBytes=[System.Text.Encoding]::UTF8.GetBytes(($payload | ConvertTo-Json -Compress)); try{ $res=Invoke-RestMethod -Method Post -Uri ('https://api.github.com/repos/'+$repo+'/releases') -Headers $headers -ContentType 'application/json; charset=utf-8' -Body $jsonBytes; Write-Host ('[RELEASED] '+$res.html_url) } catch { Write-Host ('[WARN] Tag '+$tag+' pushed, but GitHub Release creation failed: '+$_.Exception.Message) }"
)

if exist "%BB_NOTES_FILE%" del /q "%BB_NOTES_FILE%" >nul 2>nul

echo.
echo [DONE] All set!
pause