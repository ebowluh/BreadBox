# _setup.ps1
# BreadBox Studio - Animated Setup & Environment Check
# Pure 7-bit ASCII source (PowerShell 5.1+ & 7+ safe regardless of UTF-8 BOM)

$ErrorActionPreference = 'SilentlyContinue'
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $RootDir) { $RootDir = (Get-Location).Path }
Set-Location -LiteralPath $RootDir

# Enable UTF-8 and 24-bit ANSI Virtual Terminal colors (Windows Terminal + conhost)
try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    [Console]::InputEncoding  = [System.Text.Encoding]::UTF8
} catch {}

try {
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class BreadBoxConsoleVt {
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr GetStdHandle(int nStdHandle);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetConsoleMode(IntPtr hConsoleHandle, out uint lpMode);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetConsoleMode(IntPtr hConsoleHandle, uint dwMode);
    public static void Enable() {
        IntPtr h = GetStdHandle(-11);
        uint mode;
        if (GetConsoleMode(h, out mode)) {
            SetConsoleMode(h, mode | 0x0004);
        }
    }
}
"@ -ErrorAction SilentlyContinue
    [BreadBoxConsoleVt]::Enable()
} catch {}

$ESC = [char]27
function Fg([int]$r, [int]$g, [int]$b) { return "$ESC[38;2;$r;$g;${b}m" }
$RST = "$ESC[0m"

# Warm non-blue BreadBox theme palette
$C_TEXT    = Fg 237 236 232  # #edece8
$C_MUTED   = Fg 154 150 140  # #9a968c
$C_DIM     = Fg 102  98  91  # #66625b
$C_BORDER  = Fg  62  60  55  # #3e3c37
$C_SAGE    = Fg 158 196 166  # #9ec4a6
$C_SAND    = Fg 216 196 138  # #d8c48a
$C_PEACH   = Fg 223 168 142  # #dfa88e
$C_ROSE    = Fg 212 150 150  # #d49696

# Resolve active accent RGB (read ./breadbox_data/settings.json if available)
$AccentHex = '#d8c48a'
$AccentMap = @{
    sand     = '#d8c48a'
    peach    = '#dfa88e'
    sage     = '#9ec4a6'
    lavender = '#c2b0e0'
    mauve    = '#d4a6c2'
    rose     = '#d49696'
}
$SettingsPath = Join-Path $RootDir 'breadbox_data\settings.json'
if (Test-Path -LiteralPath $SettingsPath) {
    try {
        $cfg = [System.IO.File]::ReadAllText($SettingsPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($cfg.accentPreset -eq 'custom' -and $cfg.customAccentHex -match '^#[0-9a-fA-F]{6}$') {
            $AccentHex = $cfg.customAccentHex
        } elseif ($cfg.accentPreset -and $AccentMap.ContainsKey([string]$cfg.accentPreset)) {
            $AccentHex = $AccentMap[[string]$cfg.accentPreset]
        }
    } catch {}
}

function Parse-HexRgb([string]$hex) {
    $h = $hex.TrimStart('#')
    return @(
        [Convert]::ToInt32($h.Substring(0, 2), 16),
        [Convert]::ToInt32($h.Substring(2, 2), 16),
        [Convert]::ToInt32($h.Substring(4, 2), 16)
    )
}

$AccentRgb = Parse-HexRgb $AccentHex
$C_ACCENT  = Fg $AccentRgb[0] $AccentRgb[1] $AccentRgb[2]

# Exact titleConveyorRight gradient stops from styles/base.css + styles/home.css (11s loop)
$GradStops = @(
    @{ p = 0.00; c = $AccentRgb },
    @{ p = 0.22; c = @(216, 206, 185) },
    @{ p = 0.42; c = @(157, 152, 145) },
    @{ p = 0.54; c = @(105, 102,  98) },
    @{ p = 0.68; c = @(142, 137, 130) },
    @{ p = 0.84; c = @(207, 196, 173) },
    @{ p = 1.00; c = $AccentRgb }
)

$GradLutSize = 256
$GradLut = New-Object 'object[]' $GradLutSize
for ($i = 0; $i -lt $GradLutSize; $i++) {
    $t = $i / [double]$GradLutSize
    $s0 = $GradStops[0]
    $s1 = $GradStops[$GradStops.Count - 1]
    for ($k = 0; $k -lt $GradStops.Count - 1; $k++) {
        if ($t -ge $GradStops[$k].p -and $t -le $GradStops[$k + 1].p) {
            $s0 = $GradStops[$k]
            $s1 = $GradStops[$k + 1]
            break
        }
    }
    $span = $s1.p - $s0.p
    $f = if ($span -gt 0) { ($t - $s0.p) / $span } else { 0.0 }
    $r = [int][Math]::Round($s0.c[0] + ($s1.c[0] - $s0.c[0]) * $f)
    $g = [int][Math]::Round($s0.c[1] + ($s1.c[1] - $s0.c[1]) * $f)
    $b = [int][Math]::Round($s0.c[2] + ($s1.c[2] - $s0.c[2]) * $f)
    $GradLut[$i] = "$ESC[38;2;$r;$g;${b}m"
}

$AsciiFallbackBanner = @(
    '  ____                      _ ____            '
    ' | __ ) _ __ ___  __ _  __| | __ )  _____  __'
    ' |  _ \| ''__/ _ \/ _` |/ _` |  _ \ / _ \ \/ /'
    ' | |_) | | |  __/ (_| | (_| | |_) | (_) >  < '
    ' |____/|_|  \___|\__,_|\__,_|____/ \___/_/\_\'
)

function Load-BannerLines {
    foreach ($candidate in @((Join-Path $RootDir 'banner.txt'), (Join-Path $RootDir 'img\banner.txt'))) {
        if (Test-Path -LiteralPath $candidate) {
            try {
                $raw = [System.IO.File]::ReadAllLines($candidate, [System.Text.Encoding]::UTF8)
                $nonEmpty = @()
                foreach ($ln in $raw) {
                    $clean = ($ln -replace [char]0x2804, ' ') -replace [char]0x2800, ' '
                    if ($clean.Trim().Length -gt 0) {
                        $nonEmpty += $clean
                    }
                }
                if ($nonEmpty.Count -ge 4) {
                    return @{ Lines = $nonEmpty; IsBraille = $true }
                }
            } catch {}
        }
    }
    return @{ Lines = $AsciiFallbackBanner; IsBraille = $false }
}

function Trim-BannerMargins([string[]]$lines) {
    $minCol = 99999
    $maxCol = -1
    foreach ($ln in $lines) {
        for ($c = 0; $c -lt $ln.Length; $c++) {
            if ($ln[$c] -ne ' ') {
                if ($c -lt $minCol) { $minCol = $c }
                if ($c -gt $maxCol) { $maxCol = $c }
            }
        }
    }
    if ($maxCol -lt $minCol) { return $lines }
    $out = @()
    foreach ($ln in $lines) {
        $padded = $ln.PadRight($maxCol + 1, ' ')
        $out += $padded.Substring($minCol, ($maxCol - $minCol + 1))
    }
    return $out
}

function Resample-BrailleBanner([string[]]$lines, [int]$targetCols) {
    $srcCols = $lines[0].Length
    $srcRows = $lines.Count
    if ($targetCols -ge $srcCols) { return $lines }

    $srcW = $srcCols * 2
    $srcH = $srcRows * 4
    $targetRows = [Math]::Max(5, [int][Math]::Round($srcRows * ($targetCols / [double]$srcCols)))
    $dstW = $targetCols * 2
    $dstH = $targetRows * 4

    $bitAt = @(
        @(0x01, 0x08),
        @(0x02, 0x10),
        @(0x04, 0x20),
        @(0x40, 0x80)
    )

    $grid = New-Object 'bool[,]' $srcW, $srcH
    for ($r = 0; $r -lt $srcRows; $r++) {
        $ln = $lines[$r]
        for ($c = 0; $c -lt $srcCols; $c++) {
            $code = [int][char]$ln[$c]
            if ($code -ge 0x2800 -and $code -le 0x28FF) {
                $bits = $code - 0x2800
                for ($dy = 0; $dy -lt 4; $dy++) {
                    for ($dx = 0; $dx -lt 2; $dx++) {
                        if (($bits -band $bitAt[$dy][$dx]) -ne 0) {
                            $grid[($c * 2 + $dx), ($r * 4 + $dy)] = $true
                        }
                    }
                }
            }
        }
    }

    $result = @()
    for ($tr = 0; $tr -lt $targetRows; $tr++) {
        $sb = New-Object System.Text.StringBuilder $targetCols
        for ($tc = 0; $tc -lt $targetCols; $tc++) {
            $bits = 0
            for ($dy = 0; $dy -lt 4; $dy++) {
                $ty = $tr * 4 + $dy
                $sy0 = [int][Math]::Floor($ty * $srcH / [double]$dstH)
                $sy1 = [Math]::Min($srcH - 1, [int][Math]::Floor(($ty + 1) * $srcH / [double]$dstH))
                for ($dx = 0; $dx -lt 2; $dx++) {
                    $tx = $tc * 2 + $dx
                    $sx0 = [int][Math]::Floor($tx * $srcW / [double]$dstW)
                    $sx1 = [int][Math]::Min($srcW - 1, [int][Math]::Floor(($tx + 1) * $srcW / [double]$dstW))
                    $hits = 0
                    $total = 0
                    for ($sy = $sy0; $sy -le $sy1; $sy++) {
                        for ($sx = $sx0; $sx -le $sx1; $sx++) {
                            $total++
                            if ($grid[$sx, $sy]) { $hits++ }
                        }
                    }
                    if ($hits -gt 0 -and ($hits / [double]$total) -ge 0.25) {
                        $bits = $bits -bor $bitAt[$dy][$dx]
                    }
                }
            }
            if ($bits -eq 0) {
                [void]$sb.Append(' ')
            } else {
                [void]$sb.Append([char](0x2800 + $bits))
            }
        }
        $result += $sb.ToString()
    }
    return $result
}

function Get-WindowWidth {
    try {
        $w = [Console]::WindowWidth
        if ($w -gt 20) { return $w }
    } catch {}
    return 120
}

$BannerInfo = Load-BannerLines
$TrimmedBanner = Trim-BannerMargins $BannerInfo.Lines
$FullBannerCols = $TrimmedBanner[0].Length

try {
    $winW = Get-WindowWidth
    if ($winW -lt ($FullBannerCols + 6)) {
        $targetWinW = [Math]::Min([Console]::LargestWindowWidth, $FullBannerCols + 8)
        if ($targetWinW -gt $winW) {
            if ([Console]::BufferWidth -lt $targetWinW) {
                [Console]::SetBufferSize($targetWinW, [Math]::Max([Console]::BufferHeight, 40))
            }
            [Console]::SetWindowSize($targetWinW, [Math]::Max([Console]::WindowHeight, 34))
        }
    }
} catch {}

$ActiveWinWidth = Get-WindowWidth
if ($BannerInfo.IsBraille) {
    $BannerFitCols = [Math]::Min($FullBannerCols, [Math]::Max(68, $ActiveWinWidth - 6))
    $ActiveBanner = Resample-BrailleBanner $TrimmedBanner $BannerFitCols
} else {
    $ActiveBanner = $TrimmedBanner
}
$BannerWidth = $ActiveBanner[0].Length

$BannerRowsData = @()
foreach ($rowStr in $ActiveBanner) {
    $chars = $rowStr.ToCharArray()
    $BannerRowsData += ,$chars
}

$SpinnerFrames = @(
    [char]0x280B, [char]0x2819, [char]0x2839, [char]0x2838, [char]0x283C,
    [char]0x2834, [char]0x2826, [char]0x2827, [char]0x2807, [char]0x280F
)
$CH_DOT  = [char]0x22C5
$CH_LINE = [char]0x2500

$StartWatch = [System.Diagnostics.Stopwatch]::StartNew()
$script:FrameCounter = 0

$script:Steps = @(
    @{ Id = 1; Title = 'Python 3.8+ Runtime';          Detail = 'Local HTTP & ./breadbox_data/ persistence engine'; Status = 'pending'; Note = '' },
    @{ Id = 2; Title = 'Core Files & Storage Folders'; Detail = 'index.html, server.py, _server.bat, ./saves/';      Status = 'pending'; Note = '' },
    @{ Id = 3; Title = 'Local Fonts & Shortcut Icon';  Detail = 'Agbalumo, Batangas, Fira Code & img/logo.ico';      Status = 'pending'; Note = '' },
    @{ Id = 4; Title = 'Offline Three.js r170 Engine'; Detail = './vendor/three/ WebGL core & orbit/gizmo addons';   Status = 'pending'; Note = '' },
    @{ Id = 5; Title = 'Server Modules & Port Check';  Detail = 'Stdlib checks & localhost TCP port availability';   Status = 'pending'; Note = '' }
)
$script:LiveStatusLine = 'Initializing pre-flight workbench checks...'
$script:BottomPromptLine = ''
$script:Warnings = 0
$script:Errors = 0
$script:PyExe = $null

function Center-Text([string]$text, [int]$width) {
    if ($text.Length -ge $width) { return $text }
    $pad = [int][Math]::Floor(($width - $text.Length) / 2)
    return (' ' * $pad) + $text
}

function Render-Dashboard {
    $script:FrameCounter++
    $winW = Get-WindowWidth
    $panelW = [Math]::Min([Math]::Max(74, $BannerWidth), $winW - 4)
    $leftPad = [Math]::Max(0, [int][Math]::Floor(($winW - $BannerWidth) / 2))
    $padStr = ' ' * $leftPad

    $elapsedSec = $StartWatch.Elapsed.TotalSeconds
    $phase = ($elapsedSec / 11.0) - [Math]::Floor($elapsedSec / 11.0)
    $spinChar = $SpinnerFrames[$script:FrameCounter % $SpinnerFrames.Count]

    $sb = New-Object System.Text.StringBuilder 8192
    [void]$sb.Append("$ESC[H")
    [void]$sb.Append("$ESC[K`n")

    foreach ($chars in $BannerRowsData) {
        [void]$sb.Append($padStr)
        $lastLut = -1
        for ($x = 0; $x -lt $chars.Length; $x++) {
            $ch = $chars[$x]
            if ($ch -eq ' ') {
                [void]$sb.Append(' ')
            } else {
                $u = ($x / [double]($BannerWidth * 2)) - $phase
                $u = $u - [Math]::Floor($u)
                $lutIdx = [int][Math]::Floor($u * $GradLutSize)
                if ($lutIdx -ge $GradLutSize) { $lutIdx = $GradLutSize - 1 }
                if ($lutIdx -ne $lastLut) {
                    [void]$sb.Append($GradLut[$lutIdx])
                    $lastLut = $lutIdx
                }
                [void]$sb.Append($ch)
            }
        }
        [void]$sb.Append("$RST$ESC[K`n")
    }

    $tag = "[   Open Source  $CH_DOT  Free  $CH_DOT  Refined   ]"
    $sub = 'BreadBox Setup & Offline Readiness Check'
    [void]$sb.Append("$C_DIM" + (Center-Text $tag $winW) + "$RST$ESC[K`n")
    [void]$sb.Append("$C_MUTED" + (Center-Text $sub $winW) + "$RST$ESC[K`n")

    $contentLeft = ' ' * [Math]::Max(2, [int][Math]::Floor(($winW - $panelW) / 2))
    $rule = New-Object System.String($CH_LINE, $panelW)
    [void]$sb.Append("$contentLeft$C_BORDER$rule$RST$ESC[K`n")

    foreach ($st in $script:Steps) {
        $badge = switch ($st.Status) {
            'pending' { "$C_DIM[ .. ]$RST" }
            'running' { "$C_ACCENT[ $spinChar  ]$RST" }
            'ok'      { "$C_SAGE[ OK ]$RST" }
            'warn'    { "$C_SAND[WARN]$RST" }
            'err'     { "$C_ROSE[ERR ]$RST" }
        }
        $titleCol = switch ($st.Status) {
            'running' { $C_TEXT }
            'ok'      { $C_TEXT }
            'warn'    { $C_SAND }
            'err'     { $C_ROSE }
            default   { $C_MUTED }
        }
        $rightTxt = if ($st.Note) { $st.Note } else { $st.Detail }
        $rightCol = if ($st.Status -eq 'err') { $C_ROSE } elseif ($st.Status -eq 'warn') { $C_SAND } else { $C_MUTED }

        $titlePad = $st.Title.PadRight(31, ' ')
        [void]$sb.Append("$contentLeft $badge $titleCol$titlePad$RST $rightCol$rightTxt$RST$ESC[K`n")
    }

    [void]$sb.Append("$contentLeft$C_BORDER$rule$RST$ESC[K`n")
    if ($script:LiveStatusLine) {
        [void]$sb.Append("$contentLeft $C_PEACH>$RST $C_TEXT$($script:LiveStatusLine)$RST$ESC[K`n")
    } else {
        [void]$sb.Append("$ESC[K`n")
    }

    if ($script:BottomPromptLine) {
        [void]$sb.Append("`n$contentLeft $($script:BottomPromptLine)$RST$ESC[K`n")
    } else {
        [void]$sb.Append("$ESC[K`n")
    }

    [void]$sb.Append("$ESC[J")
    [Console]::Write($sb.ToString())
}

function Find-Python38 {
    foreach ($cmd in @('py', 'python')) {
        $argsList = if ($cmd -eq 'py') { @('-3', '-c', 'import sys; assert sys.version_info >= (3, 8); print(sys.executable)') } else { @('-c', 'import sys; assert sys.version_info >= (3, 8); print(sys.executable)') }
        try {
            $out = & $cmd @argsList 2>$null
            if ($LASTEXITCODE -eq 0 -and $out) {
                $cand = ($out | Select-Object -First 1).Trim()
                if ($cand -and (Test-Path -LiteralPath $cand)) { return $cand }
            }
        } catch {}
    }

    $patterns = @(
        (Join-Path $env:LocalAppData 'Programs\Python\Python3*\python.exe'),
        (Join-Path $env:ProgramFiles 'Python3*\python.exe')
    )
    foreach ($pat in $patterns) {
        foreach ($exe in (Get-ChildItem -Path $pat -ErrorAction SilentlyContinue | Sort-Object FullName -Descending)) {
            try {
                & $exe.FullName -c 'import sys; assert sys.version_info >= (3, 8)' 2>$null
                if ($LASTEXITCODE -eq 0) { return $exe.FullName }
            } catch {}
        }
    }
    return $null
}

function Wait-AnimatedDelay([int]$ms) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    while ($sw.ElapsedMilliseconds -lt $ms) {
        Render-Dashboard
        Start-Sleep -Milliseconds 55
    }
}

function Wait-ProcessAnimated([string]$filePath, [string[]]$argList, [int]$stepIdx, [string]$prefixMsg) {
    $ps = [PowerShell]::Create()
    $outCol = New-Object 'System.Management.Automation.PSDataCollection[psobject]'
    $errCol = New-Object 'System.Management.Automation.PSDataCollection[psobject]'
    try {
        [void]$ps.AddScript({
            param($exe, $wd, $argsArr, $outSink, $errSink)
            Set-Location -LiteralPath $wd
            $oldPref = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            try {
                & $exe @argsArr 2>&1 | ForEach-Object {
                    if ($_ -is [System.Management.Automation.ErrorRecord]) {
                        $errSink.Add($_.ToString())
                    } else {
                        $outSink.Add([string]$_)
                    }
                }
                return [int]$LASTEXITCODE
            } finally {
                $ErrorActionPreference = $oldPref
            }
        }).AddArgument($filePath).AddArgument($RootDir).AddArgument($argList).AddArgument($outCol).AddArgument($errCol)

        $async = $ps.BeginInvoke()
        while (-not $async.IsCompleted) {
            if ($outCol.Count -gt 0) {
                $last = ([string]$outCol[$outCol.Count - 1]).Trim()
                if ($last) {
                    if ($last.Length -gt 62) { $last = $last.Substring(0, 59) + '...' }
                    $script:Steps[$stepIdx].Note = "$prefixMsg $last"
                    $script:LiveStatusLine = $last
                }
            }
            Render-Dashboard
            Start-Sleep -Milliseconds 55
        }
        $ret = $ps.EndInvoke($async)
        $code = 1
        if ($ret -and $ret.Count -gt 0 -and $null -ne $ret[$ret.Count - 1]) {
            $code = [int]$ret[$ret.Count - 1]
        } elseif (-not $ps.HadErrors -and $errCol.Count -eq 0) {
            $code = 0
        }
        return @{
            Code   = $code
            StdOut = ($outCol -join "`n")
            StdErr = ($errCol -join "`n")
        }
    } finally {
        $ps.Dispose()
    }
}

function Prompt-YesNoAnimated([string]$questionText, [bool]$defaultYes = $true) {
    $hint = if ($defaultYes) { '[Y/n]' } else { '[y/N]' }
    $script:BottomPromptLine = "$C_ACCENT?$RST $C_TEXT$questionText $C_SAND$hint$RST"

    try {
        while ([Console]::KeyAvailable) { [void][Console]::ReadKey($true) }
    } catch {}

    while ($true) {
        Render-Dashboard
        try {
            if ([Console]::KeyAvailable) {
                $k = [Console]::ReadKey($true)
                if ($k.Key -eq [ConsoleKey]::Y) {
                    $script:BottomPromptLine = ''
                    return $true
                }
                if ($k.Key -eq [ConsoleKey]::N -or $k.Key -eq [ConsoleKey]::Escape) {
                    $script:BottomPromptLine = ''
                    return $false
                }
                if ($k.Key -eq [ConsoleKey]::Enter) {
                    $script:BottomPromptLine = ''
                    return $defaultYes
                }
            }
        } catch {
            $ans = Read-Host $questionText
            $script:BottomPromptLine = ''
            if ([string]::IsNullOrWhiteSpace($ans)) { return $defaultYes }
            return ($ans.Trim().ToLower().StartsWith('y'))
        }
        Start-Sleep -Milliseconds 55
    }
}

$exitCode = 1
try {
    [Console]::CursorVisible = $false
    [Console]::Write("$ESC[2J$ESC[H")
    Render-Dashboard

    # ------------------------------------------------------------
    # STEP 1: Python 3.8+
    # ------------------------------------------------------------
    $script:Steps[0].Status = 'running'
    $script:LiveStatusLine = 'Locating Python 3.8+ runtime...'
    Wait-AnimatedDelay 220

    $script:PyExe = Find-Python38
    if (-not $script:PyExe) {
        $winget = Get-Command winget -ErrorAction SilentlyContinue
        if (-not $winget) {
            $script:Steps[0].Status = 'err'
            $script:Steps[0].Note = 'Python 3.8+ missing (install from python.org, check Add to PATH)'
            $script:Errors++
            Start-Process 'https://www.python.org/downloads/'
        } else {
            $script:Steps[0].Note = 'Python missing - launching winget installer...'
            $script:LiveStatusLine = 'Installing Python 3.12 via winget (approve UAC prompt if asked)...'
            Render-Dashboard

            [Console]::CursorVisible = $true
            Write-Host "`n"
            & winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
            [Console]::CursorVisible = $false
            [Console]::Write("$ESC[2J$ESC[H")

            $script:PyExe = Find-Python38
            if (-not $script:PyExe) {
                $script:Steps[0].Status = 'err'
                $script:Steps[0].Note = 'Python install incomplete - close window & re-run SETUP.bat'
                $script:Errors++
            }
        }
    }

    if ($script:PyExe) {
        $ver = (& $script:PyExe -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}')" 2>$null | Select-Object -First 1).Trim()
        $script:Steps[0].Status = 'ok'
        $script:Steps[0].Note = "Python $ver ready"
    }

    # ------------------------------------------------------------
    # STEP 2: Core Files & Storage Folders
    # ------------------------------------------------------------
    $script:Steps[1].Status = 'running'
    $script:LiveStatusLine = 'Checking core workbench files & ./breadbox_data/ + ./saves/...'
    Wait-AnimatedDelay 180

    $missingCore = @()
    foreach ($rel in @('index.html', 'server.py', '_server.bat', 'vendor_three.py', 'src\main.js')) {
        if (-not (Test-Path -LiteralPath (Join-Path $RootDir $rel))) {
            $missingCore += $rel
        }
    }
    New-Item -ItemType Directory -Path (Join-Path $RootDir 'breadbox_data') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $RootDir 'saves') -Force | Out-Null

    if ($missingCore.Count -gt 0) {
        $script:Steps[1].Status = 'err'
        $script:Steps[1].Note = 'Missing: ' + ($missingCore -join ', ')
        $script:Errors++
    } elseif (-not (Test-Path -LiteralPath (Join-Path $RootDir 'breadbox_data')) -or -not (Test-Path -LiteralPath (Join-Path $RootDir 'saves'))) {
        $script:Steps[1].Status = 'err'
        $script:Steps[1].Note = 'Cannot create breadbox_data or saves folders'
        $script:Errors++
    } else {
        $script:Steps[1].Status = 'ok'
        $script:Steps[1].Note = 'Core app files & disk folders verified'
    }

    # ------------------------------------------------------------
    # STEP 3: Local Fonts & Icon
    # ------------------------------------------------------------
    $script:Steps[2].Status = 'running'
    $script:LiveStatusLine = 'Verifying local fonts and img/logo.ico...'
    Wait-AnimatedDelay 180

    $missingAssets = @()
    foreach ($rel in @('fonts\Agbalumo-Regular.ttf', 'fonts\batangas-bold.otf', 'fonts\FiraCode-VariableFont_wght.ttf', 'img\logo.ico')) {
        if (-not (Test-Path -LiteralPath (Join-Path $RootDir $rel))) {
            $missingAssets += $rel
        }
    }
    if ($missingAssets.Count -gt 0) {
        $script:Steps[2].Status = 'warn'
        $script:Steps[2].Note = 'Missing: ' + ($missingAssets -join ', ')
        $script:Warnings++
    } else {
        $script:Steps[2].Status = 'ok'
        $script:Steps[2].Note = 'All 3 local fonts + img/logo.ico verified'
    }

    # ------------------------------------------------------------
    # STEP 4: Offline Three.js r170
    # ------------------------------------------------------------
    $script:Steps[3].Status = 'running'
    $script:LiveStatusLine = 'Checking local Three.js r170 vendor files...'

    if (-not $script:PyExe) {
        $script:Steps[3].Status = 'err'
        $script:Steps[3].Note = 'Skipped (Python 3.8+ required)'
        $script:Errors++
    } else {
        $chk = Wait-ProcessAnimated $script:PyExe @('vendor_three.py', '--check') 3 'Checking:'
        if ($chk.Code -eq 0) {
            $script:Steps[3].Status = 'ok'
            $script:Steps[3].Note = 'Local Three.js r170 & addons verified'
        } else {
            $script:LiveStatusLine = 'Downloading missing Three.js r170 files into ./vendor/three/...'
            $dl = Wait-ProcessAnimated $script:PyExe @('vendor_three.py') 3 'Fetching:'
            if ($dl.Code -eq 0) {
                $script:Steps[3].Status = 'ok'
                $script:Steps[3].Note = 'Vendored Three.js r170 for offline use'
            } else {
                $errDetail = ($dl.StdErr -split "`n" | Where-Object { $_.Trim() } | Select-Object -Last 1)
                if (-not $errDetail) {
                    $errDetail = ($dl.StdOut -split "`n" | Where-Object { $_.Trim() } | Select-Object -Last 1)
                }
                if (-not $errDetail) { $errDetail = "Exit code $($dl.Code)" }
                if ($errDetail.Length -gt 64) { $errDetail = $errDetail.Substring(0, 61) + '...' }
                $script:Steps[3].Status = 'err'
                $script:Steps[3].Note = "Failed: $errDetail"
                $script:Errors++
            }
        }
    }

    # ------------------------------------------------------------
    # STEP 5: Server Modules & Port Check
    # ------------------------------------------------------------
    $script:Steps[4].Status = 'running'
    $script:LiveStatusLine = 'Testing Python stdlib & checking localhost port...'
    Wait-AnimatedDelay 160

    if (-not $script:PyExe) {
        $script:Steps[4].Status = 'err'
        $script:Steps[4].Note = 'Skipped (Python 3.8+ required)'
        $script:Errors++
    } else {
        & $script:PyExe -c "import http.server, json, socket, urllib.request, zipfile" 2>$null
        if ($LASTEXITCODE -ne 0) {
            $script:Steps[4].Status = 'err'
            $script:Steps[4].Note = 'Python standard library check failed'
            $script:Errors++
        } else {
            $portInfo = (& $script:PyExe -c "import json, os, socket; cfg=os.path.join('breadbox_data','server_config.json'); data=json.load(open(cfg,'r',encoding='utf-8')) if os.path.isfile(cfg) else {}; port=int(data.get('port',8123)); s=socket.socket(); s.settimeout(0.35); used=(s.connect_ex(('127.0.0.1',port))==0); s.close(); print(f'{port}|' + ('in use' if used else 'available'))" 2>$null | Select-Object -First 1).Trim()
            $parts = $portInfo -split '\|'
            $pNum = if ($parts.Count -ge 1 -and $parts[0]) { $parts[0] } else { '8123' }
            $pState = if ($parts.Count -ge 2 -and $parts[1]) { $parts[1] } else { 'available' }
            if ($pState -eq 'in use') {
                $script:Steps[4].Status = 'warn'
                $script:Steps[4].Note = "Port $pNum already in use (BreadBox may already be running)"
                $script:Warnings++
            } else {
                $script:Steps[4].Status = 'ok'
                $script:Steps[4].Note = "127.0.0.1:$pNum ready (100% offline)"
            }
        }
    }

    # ------------------------------------------------------------
    # Summary & Shortcut Creation + Launch Prompt
    # ------------------------------------------------------------
    if ($script:Errors -gt 0) {
        $script:LiveStatusLine = "$($C_ROSE)Setup finished with $($script:Errors) error(s). Please resolve above items first.$RST"
        $script:BottomPromptLine = "$($C_MUTED)Press any key to exit...$RST"
        Render-Dashboard
        try {
            while ([Console]::KeyAvailable) { [void][Console]::ReadKey($true) }
            [void][Console]::ReadKey($true)
        } catch {}
        $exitCode = 1
    } else {
        if ($script:Warnings -eq 0) {
            $script:LiveStatusLine = "$($C_SAGE)All checks passed! BreadBox Studio is ready for offline use.$RST"
        } else {
            $script:LiveStatusLine = "$($C_SAND)Ready with $($script:Warnings) warning(s) - review above.$RST"
        }

        $makeDesktop = Prompt-YesNoAnimated 'Also create a BreadBox shortcut on your Desktop?' $true

        $script:LiveStatusLine = 'Creating BreadBox shortcut...'
        Render-Dashboard

        $ws = New-Object -ComObject WScript.Shell
        $cleanRoot = $RootDir.TrimEnd('\')
        $targetBat = Join-Path $cleanRoot '_server.bat'
        $iconPath  = Join-Path $cleanRoot 'img\logo.ico'

        $createShortcut = {
            param([string]$lnkFile)
            $sc = $ws.CreateShortcut($lnkFile)
            $sc.TargetPath = $targetBat
            $sc.WorkingDirectory = $cleanRoot
            if (Test-Path -LiteralPath $iconPath) {
                $sc.IconLocation = "$iconPath,0"
            }
            $sc.Description = 'Launch BreadBox Studio'
            $sc.Save()
        }

        $madeRoot = $false
        $madeDesk = $false
        try {
            & $createShortcut (Join-Path $cleanRoot 'BreadBox.lnk')
            $madeRoot = $true
            if ($makeDesktop) {
                $deskDir = [Environment]::GetFolderPath('Desktop')
                if ($deskDir) {
                    & $createShortcut (Join-Path $deskDir 'BreadBox.lnk')
                    $madeDesk = $true
                }
            }
        } catch {}

        if ($madeRoot -and $madeDesk) {
            $script:LiveStatusLine = "$($C_SAGE)Created BreadBox shortcut in root folder + on Desktop!$RST"
        } elseif ($madeRoot) {
            $script:LiveStatusLine = "$($C_SAGE)Created BreadBox shortcut in root folder!$RST"
        } else {
            $script:LiveStatusLine = "$($C_SAND)Could not create BreadBox.lnk shortcut (you can still run _server.bat).$RST"
        }

        $launchNow = Prompt-YesNoAnimated 'Launch BreadBox Studio now?' $true
        $exitCode = if ($launchNow) { 0 } else { 2 }
    }
} finally {
    [Console]::Write($RST)
    try { [Console]::CursorVisible = $true } catch {}
    if ($exitCode -eq 0) {
        [Console]::Write("$ESC[2J$ESC[H")
    } else {
        [Console]::WriteLine('')
    }
}

exit $exitCode