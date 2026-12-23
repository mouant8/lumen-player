param(
    [Parameter(Mandatory = $true)]
    [string]$Version,
    [string]$Notes = "",
    [switch]$SkipPush
)

$ErrorActionPreference = "Stop"
$AppRoot = $PSScriptRoot

function Find-GhCli {
    $pluginGh = "$env:USERPROFILE\.gemini\config\plugins\github\skills\github\scripts\gh.cmd"
    if (Test-Path $pluginGh) { return $pluginGh }
    $cmd = Get-Command gh -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    throw "GitHub CLI (gh) not found."
}

$keyFile = Join-Path $env:USERPROFILE ".tauri\lumen-player.key"
if (-not (Test-Path $keyFile)) {
    throw "Tauri signing private key not found at $keyFile"
}

if ([string]::IsNullOrWhiteSpace($Notes)) {
    $Notes = "Lumen Player v$Version"
}

Write-Host "Updating version to $Version..." -ForegroundColor Cyan

# package.json
$pkgPath = Join-Path $AppRoot "package.json"
$pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
$pkg.version = $Version
[IO.File]::WriteAllText($pkgPath, (($pkg | ConvertTo-Json -Depth 10) + "`n"), (New-Object Text.UTF8Encoding($false)))

# tauri.conf.json
$confPath = Join-Path $AppRoot "src-tauri\tauri.conf.json"
$conf = Get-Content $confPath -Raw | ConvertFrom-Json
$conf.version = $Version
[IO.File]::WriteAllText($confPath, (($conf | ConvertTo-Json -Depth 10) + "`n"), (New-Object Text.UTF8Encoding($false)))

# Cargo.toml
$cargoPath = Join-Path $AppRoot "src-tauri\Cargo.toml"
$cargoTxt = Get-Content $cargoPath -Raw
$cargoTxt = [regex]::Replace($cargoTxt, '(?m)^version\s*=\s*"[^"]+"', "version = `"$Version`"", 1)
[IO.File]::WriteAllText($cargoPath, $cargoTxt, (New-Object Text.UTF8Encoding($false)))

# app.json
$appJsonPath = Join-Path $AppRoot "app.json"
if (Test-Path $appJsonPath) {
    $aj = Get-Content $appJsonPath -Raw | ConvertFrom-Json
    $aj.version = $Version
    [IO.File]::WriteAllText($appJsonPath, (($aj | ConvertTo-Json -Depth 10) + "`n"), (New-Object Text.UTF8Encoding($false)))
}

Write-Host "Building signed Tauri bundle..." -ForegroundColor Cyan
$env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content -Raw $keyFile).Trim()
Push-Location $AppRoot
try {
    & npm.cmd run tauri build
    if ($LASTEXITCODE -ne 0) { throw "tauri build failed" }
} finally {
    Remove-Item Env:\TAURI_SIGNING_PRIVATE_KEY -ErrorAction SilentlyContinue
    Pop-Location
}

$nsisDir = Join-Path $AppRoot "src-tauri\target\release\bundle\nsis"
$msiDir = Join-Path $AppRoot "src-tauri\target\release\bundle\msi"
$distDir = Join-Path $AppRoot "dist"
New-Item -ItemType Directory -Force -Path $distDir | Out-Null

$setupExe = Get-ChildItem $nsisDir -Filter "Lumen_*_x64-setup.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $setupExe) { throw "NSIS setup.exe not found in $nsisDir" }
$sigFile = "$($setupExe.FullName).sig"
if (-not (Test-Path $sigFile)) { throw "Updater signature not found: $sigFile" }
$sig = (Get-Content -Raw $sigFile).Trim()

$msiFile = Get-ChildItem $msiDir -Filter "Lumen_*_x64*.msi" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1

Copy-Item $setupExe.FullName $distDir -Force
Copy-Item $sigFile $distDir -Force
if ($msiFile) { Copy-Item $msiFile.FullName $distDir -Force }

$assetName = $setupExe.Name
$latestJsonPath = Join-Path $distDir "latest.json"
$manifest = [ordered]@{
    version   = $Version
    notes     = $Notes
    pub_date  = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    platforms = [ordered]@{
        "windows-x86_64" = [ordered]@{
            signature = $sig
            url       = "https://github.com/mouant8/lumen-player/releases/download/v$Version/$assetName"
        }
    }
}
[IO.File]::WriteAllText($latestJsonPath, (($manifest | ConvertTo-Json -Depth 10) + "`n"), (New-Object Text.UTF8Encoding($false)))

Write-Host "[OK] Built & generated $latestJsonPath" -ForegroundColor Green

if ($SkipPush) {
    Write-Host "[SKIP] -SkipPush set. Release artifacts are ready in $distDir" -ForegroundColor Yellow
    exit 0
}

$gh = Find-GhCli
Push-Location $AppRoot
try {
    & git add -A
    & git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) {
        & git commit -m "chore: release v$Version"
    }
    & git push origin main
    & git tag -f "v$Version"
    & git push -f origin "v$Version"

    $assets = @($setupExe.FullName, $sigFile, $latestJsonPath)
    if ($msiFile) { $assets += $msiFile.FullName }

    & $gh release create "v$Version" @assets --title "Lumen Player v$Version" --notes $Notes --repo mouant8/lumen-player
    if ($LASTEXITCODE -ne 0) { throw "gh release create failed" }
} finally {
    Pop-Location
}

Write-Host "[DONE] Published https://github.com/mouant8/lumen-player/releases/tag/v$Version" -ForegroundColor Green
