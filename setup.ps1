param(
    [switch]$VerifyOnly,
    [switch]$DevOnly,
    [switch]$RefreshMpv,
    [string]$LibMpvPath = "",
    [switch]$CreateShortcut
)

$ErrorActionPreference = "Stop"
$AppRoot = $PSScriptRoot

if (-not [Environment]::Is64BitOperatingSystem) {
    throw "Windows x64 is required."
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " Setup: Lumen Player" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

function Test-SafePath([string]$p) {
    if ([string]::IsNullOrWhiteSpace($p)) { return $false }
    try { return (Test-Path -LiteralPath $p) } catch { return $false }
}

function Find-VSInstall {
    $vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
    if (Test-SafePath $vswhere) {
        $p = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null
        if ($p -and (Test-SafePath $p)) { return $p }
    }
    return $null
}

function Find-CargoBin {
    $cmd = Get-Command cargo -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $fallback = Join-Path $env:USERPROFILE ".cargo\bin\cargo.exe"
    if (Test-SafePath $fallback) { return $fallback }
    return $null
}

$cargoBinDir = Join-Path $env:USERPROFILE ".cargo\bin"
if ((Test-SafePath $cargoBinDir) -and ($env:PATH -notlike "*$cargoBinDir*")) {
    $env:PATH = "$cargoBinDir;$env:PATH"
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npmCmd) { $npmCmd = Get-Command npm -ErrorAction SilentlyContinue }
$cargoCmd = Find-CargoBin
$rustcCmd = Get-Command rustc -ErrorAction SilentlyContinue
$vsPath = Find-VSInstall

$mpvDll = Join-Path $AppRoot "src-tauri\binaries\libmpv-2.dll"
$releaseExe = Join-Path $AppRoot "src-tauri\target\release\lumen-player.exe"

if ($VerifyOnly) {
    $okAll = $true
    if (Test-SafePath (Join-Path $AppRoot "package.json")) { Write-Host "[OK]   package.json" -ForegroundColor Green } else { Write-Host "[MISS] package.json" -ForegroundColor Red; $okAll = $false }
    if (Test-SafePath (Join-Path $AppRoot "src-tauri\Cargo.toml")) { Write-Host "[OK]   Cargo.toml" -ForegroundColor Green } else { Write-Host "[MISS] Cargo.toml" -ForegroundColor Red; $okAll = $false }
    if ($nodeCmd) { Write-Host ("[OK]   Node.js          -> " + (& $nodeCmd.Source -v)) -ForegroundColor Green } else { Write-Host "[MISS] Node.js (install LTS: winget install OpenJS.NodeJS.LTS)" -ForegroundColor Yellow; $okAll = $false }
    if ($npmCmd) { Write-Host ("[OK]   npm              -> " + $npmCmd.Source) -ForegroundColor Green } else { Write-Host "[MISS] npm" -ForegroundColor Yellow; $okAll = $false }
    if ($rustcCmd -and $cargoCmd) { Write-Host ("[OK]   Rust/Cargo       -> " + (& $rustcCmd.Source --version)) -ForegroundColor Green } else { Write-Host "[MISS] Rust/Cargo (install via https://rustup.rs/ or winget install Rustlang.Rustup)" -ForegroundColor Yellow; $okAll = $false }
    if ($vsPath) { Write-Host ("[OK]   MSVC Build Tools -> " + $vsPath) -ForegroundColor Green } else { Write-Host "[MISS] Visual Studio C++ x64 Build Tools" -ForegroundColor Yellow; $okAll = $false }
    if (Test-SafePath $mpvDll) { Write-Host ("[OK]   libmpv-2.dll     -> " + $mpvDll) -ForegroundColor Green } else { Write-Host "[INFO] libmpv-2.dll will be downloaded during setup.ps1" -ForegroundColor DarkGray }
    if (Test-SafePath $releaseExe) { Write-Host ("[OK]   Binary           -> " + $releaseExe) -ForegroundColor Green } else { Write-Host "[INFO] Release binary not yet built. Run .\setup.ps1 to compile." -ForegroundColor Cyan }
    if (-not $okAll) {
        Write-Host "[WARN] Required toolchain items missing. Install Node.js LTS + Rustup + Visual Studio 2022 C++ Build Tools first." -ForegroundColor Yellow
        exit 1
    }
    Write-Host "[DONE] VerifyOnly complete." -ForegroundColor Green
    exit 0
}

if (-not $nodeCmd -or -not $npmCmd) {
    throw "Node.js / npm not found. Install via: winget install OpenJS.NodeJS.LTS"
}
if (-not $rustcCmd -or -not $cargoCmd) {
    throw "Rust / Cargo not found. Install via: winget install Rustlang.Rustup"
}
if (-not $vsPath) {
    throw "Visual Studio 2022 C++ x64 Build Tools not found. Install C++ desktop workload first."
}

Push-Location $AppRoot
try {
    Write-Host "Installing Node.js packages..." -ForegroundColor Cyan
    if (Test-SafePath (Join-Path $AppRoot "package-lock.json")) {
        & $npmCmd.Source ci
    } else {
        & $npmCmd.Source install
    }
    if ($LASTEXITCODE -ne 0) { throw "npm install failed." }

    if ($LibMpvPath -and (Test-SafePath $LibMpvPath)) {
        New-Item -ItemType Directory -Force (Split-Path -Parent $mpvDll) | Out-Null
        Copy-Item -LiteralPath $LibMpvPath -Destination $mpvDll -Force
        Write-Host "[OK] Copied libmpv-2.dll from $LibMpvPath" -ForegroundColor Green
    } elseif ($RefreshMpv -or (-not (Test-SafePath $mpvDll))) {
        Write-Host "Downloading libmpv-2.dll via scripts/setup-libmpv.ps1..." -ForegroundColor Cyan
        & (Join-Path $AppRoot "scripts\setup-libmpv.ps1")
    } else {
        Write-Host "[OK] Using existing libmpv-2.dll: $mpvDll" -ForegroundColor Green
    }

    if (-not $DevOnly) {
        Write-Host "Building Lumen Player (Tauri Release + Windows Installers)..." -ForegroundColor Cyan
        & $npmCmd.Source run tauri build
        if ($LASTEXITCODE -ne 0) { throw "Tauri build failed." }
        if (Test-SafePath $releaseExe) {
            Copy-Item -LiteralPath $mpvDll -Destination (Join-Path (Split-Path -Parent $releaseExe) "libmpv-2.dll") -Force
        }
    }
} finally {
    Pop-Location
}

if ($CreateShortcut -and (Test-SafePath $releaseExe)) {
    $desktop = [Environment]::GetFolderPath("Desktop")
    $lnkPath = Join-Path $desktop "Lumen Player.lnk"
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($lnkPath)
    $sc.TargetPath = $releaseExe
    $sc.WorkingDirectory = Split-Path -Parent $releaseExe
    $sc.IconLocation = "$releaseExe,0"
    $sc.Description = "Lumen Player - Minimalist libmpv Video Player"
    $sc.Save()
    Write-Host "[OK] Desktop shortcut created: $lnkPath" -ForegroundColor Green
}

Write-Host ""
Write-Host "[DONE] Lumen Player setup complete." -ForegroundColor Green
if ((-not $DevOnly) -and (Test-SafePath $releaseExe)) {
    Write-Host "       Binary: $releaseExe" -ForegroundColor White
    Write-Host "       Installers: $AppRoot\src-tauri\target\release\bundle\" -ForegroundColor White
} else {
    Write-Host "       Run dev mode with: npm run tauri dev" -ForegroundColor White
}
