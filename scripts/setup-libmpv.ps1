# Downloads the latest Windows x86_64 libmpv-2.dll build from shinchiro/mpv-winbuild-cmake
# and places it in src-tauri/binaries/libmpv-2.dll (plus target directories if present).

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BinariesDir = Join-Path $RepoRoot "src-tauri\binaries"
$TempDir = Join-Path $env:TEMP "lumen-libmpv-setup"
$ExtractDir = Join-Path $TempDir "extracted"

Write-Host "Querying latest shinchiro/mpv-winbuild-cmake release..." -ForegroundColor Cyan
$ReleaseApiUrl = "https://api.github.com/repos/shinchiro/mpv-winbuild-cmake/releases/latest"
$Headers = @{
    "User-Agent" = "lumen-player-setup"
    "Accept"     = "application/vnd.github+json"
}

$Release = Invoke-RestMethod -Uri $ReleaseApiUrl -Headers $Headers -Method Get

# Prefer standard mpv-dev-x86_64-* (baseline x86_64 compatibility); fall back to x86_64-v3 if absent.
$Asset = $Release.assets | Where-Object { $_.name -match '^mpv-dev-x86_64-\d+.*\.7z$' } | Select-Object -First 1
if (-not $Asset) {
    $Asset = $Release.assets | Where-Object { $_.name -match '^mpv-dev-x86_64-v3-\d+.*\.7z$' } | Select-Object -First 1
}

if (-not $Asset) {
    $Available = ($Release.assets | ForEach-Object { $_.name }) -join ", "
    throw "Could not find an mpv-dev-x86_64-*.7z asset in release $($Release.tag_name). Available: $Available"
}

Write-Host "Release: $($Release.tag_name) | Asset: $($Asset.name)" -ForegroundColor Green

if (Test-Path $TempDir) {
    Remove-Item -Path $TempDir -Recurse -Force
}
New-Item -ItemType Directory -Path $ExtractDir -Force | Out-Null
New-Item -ItemType Directory -Path $BinariesDir -Force | Out-Null

$ArchivePath = Join-Path $TempDir $Asset.name
Write-Host "Downloading $($Asset.browser_download_url)..." -ForegroundColor Cyan
Invoke-WebRequest -Uri $Asset.browser_download_url -OutFile $ArchivePath -Headers $Headers

Write-Host "Extracting archive..." -ForegroundColor Cyan
$SevenZip = Get-Command "7z.exe" -ErrorAction SilentlyContinue
if ($SevenZip) {
    & $SevenZip.Source x $ArchivePath "-o$ExtractDir" -y | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "7z.exe extraction failed with exit code $LASTEXITCODE"
    }
} else {
    & tar.exe -xf $ArchivePath -C $ExtractDir
    if ($LASTEXITCODE -ne 0) {
        throw "tar.exe extraction failed with exit code $LASTEXITCODE"
    }
}

$DllFile = Get-ChildItem -Path $ExtractDir -Filter "libmpv-2.dll" -Recurse | Select-Object -First 1
if (-not $DllFile) {
    throw "libmpv-2.dll was not found inside $($Asset.name)"
}

$DestDll = Join-Path $BinariesDir "libmpv-2.dll"
Copy-Item -Path $DllFile.FullName -Destination $DestDll -Force

# Also copy into existing Cargo target profile directories if they exist.
foreach ($Profile in @("debug", "release")) {
    $TargetDir = Join-Path $RepoRoot "src-tauri\target\$Profile"
    if (Test-Path $TargetDir) {
        Copy-Item -Path $DllFile.FullName -Destination (Join-Path $TargetDir "libmpv-2.dll") -Force
    }
}

$ClientHeader = Get-ChildItem -Path $ExtractDir -Filter "client.h" -Recurse | Select-Object -First 1
if ($ClientHeader) {
    Write-Host "Extracted header: $($ClientHeader.FullName)" -ForegroundColor DarkGray
}

$SizeMB = [Math]::Round((Get-Item $DestDll).Length / 1MB, 2)
Write-Host ""
Write-Host "libmpv-2.dll installed successfully!" -ForegroundColor Green
Write-Host "  Release : $($Release.tag_name)"
Write-Host "  Asset   : $($Asset.name)"
Write-Host "  Size    : $SizeMB MB"
Write-Host "  Path    : $DestDll"
