# OpenSkydive One-Line Installer for Windows PowerShell (5.1 & 7+)
# Usage: irm https://aryamthecodebreaker.github.io/openskydive/install.ps1 | iex

$ErrorActionPreference = 'Stop'

$RepoUrl = 'https://github.com/aryamthecodebreaker/openskydive.git'
$InstallRoot = Join-Path $env:LOCALAPPDATA 'openskydive'
$AppDir = Join-Path $InstallRoot 'repo'
$BinDir = Join-Path $InstallRoot 'bin'

Write-Host ''
Write-Host '  OpenSkydive Installer (Windows)' -ForegroundColor Cyan
Write-Host '  Open-source real-time AI desktop interface' -ForegroundColor DarkGray
Write-Host '  ------------------------------------------' -ForegroundColor DarkGray

function Ensure-Command($Name, $WingetId, $Friendly) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        Write-Host "  [!] $Friendly ($Name) was not found." -ForegroundColor Yellow
        if (Get-Command winget -ErrorAction SilentlyContinue) {
            Write-Host "  [>] Installing $Friendly via winget..." -ForegroundColor Cyan
            winget install --id $WingetId -e --accept-source-agreements --accept-package-agreements
            $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
        } else {
            throw "Please install $Friendly first and re-run this command."
        }
    }
}

Ensure-Command 'git' 'Git.Git' 'Git'
Ensure-Command 'node' 'OpenJS.NodeJS.LTS' 'Node.js LTS'

if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host '  [>] Installing pnpm...' -ForegroundColor Cyan
    npm install -g pnpm
}

New-Item -ItemType Directory -Force -Path $InstallRoot | Out-Null
New-Item -ItemType Directory -Force -Path $BinDir | Out-Null

if (Test-Path (Join-Path $AppDir '.git')) {
    Write-Host '  [>] Updating existing OpenSkydive checkout...' -ForegroundColor Cyan
    git -C $AppDir pull --ff-only
} else {
    Write-Host '  [>] Cloning OpenSkydive...' -ForegroundColor Cyan
    git clone --depth 1 $RepoUrl $AppDir
}

Write-Host '  [>] Installing dependencies (zero native C++ compile required)...' -ForegroundColor Cyan
Push-Location $AppDir
try {
    pnpm install --frozen-lockfile 2>$null
    if ($LASTEXITCODE -ne 0) {
        pnpm install
    }
    Write-Host '  [>] Building OpenSkydive desktop app...' -ForegroundColor Cyan
    pnpm build:desktop
} finally {
    Pop-Location
}

$EntryScript = Join-Path $AppDir 'apps\desktop\bin\openskydive.js'
$CmdShim = Join-Path $BinDir 'openskydive.cmd'
$Ps1Shim = Join-Path $BinDir 'openskydive.ps1'

@"
@echo off
node "$EntryScript" %*
"@ | Set-Content -Path $CmdShim -Encoding ASCII

@"
& node "$EntryScript" @args
"@ | Set-Content -Path $Ps1Shim -Encoding UTF8

# Add BinDir to User PATH if not already present
$UserPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if (-not $UserPath) { $UserPath = '' }
$Segments = $UserPath -split ';' | Where-Object { $_ -ne '' }
if ($Segments -notcontains $BinDir) {
    $NewPath = ($Segments + $BinDir) -join ';'
    [Environment]::SetEnvironmentVariable('Path', $NewPath, 'User')
    $env:Path = "$env:Path;$BinDir"
    Write-Host "  [+] Added $BinDir to your User PATH." -ForegroundColor Green
}

Write-Host ''
Write-Host '  [OK] OpenSkydive is installed!' -ForegroundColor Green
Write-Host ''
Write-Host '  Quick start:' -ForegroundColor White
Write-Host '    openskydive setup     # Add Gemini, OpenAI, Claude, or local Ollama' -ForegroundColor Gray
Write-Host '    openskydive           # Launch HUD + click-through screen overlay' -ForegroundColor Gray
Write-Host '    openskydive guide     # Launch in safe Guide Mode (annotations only)' -ForegroundColor Gray
Write-Host '    openskydive doctor    # Check hardware & input backend health' -ForegroundColor Gray
Write-Host ''
& node $EntryScript doctor
