# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.

[CmdletBinding()]
param(
    [string]$Version,
    [string]$InstallerPath,
    [string]$ArchiveDir = "D:\polaris-archive",
    [string]$RemoteTarget,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$MozillaSourceRoot = "E:\polaris-build\mozilla-source"

if (-not $InstallerPath) {
    $candidates = Get-ChildItem -Path $MozillaSourceRoot -Directory -Filter "obj-*" -ErrorAction SilentlyContinue |
        ForEach-Object {
            $seaDir = Join-Path $_.FullName "dist\install\sea"
            if (Test-Path $seaDir) {
                Get-ChildItem -Path $seaDir -Filter "polaris-*.installer.exe" -File
            }
        } |
        Sort-Object LastWriteTime -Descending

    if (-not $candidates -or $candidates.Count -eq 0) {
        throw "No polaris-*.installer.exe found under $MozillaSourceRoot\obj-*\dist\install\sea\. Pass -InstallerPath explicitly."
    }
    $InstallerPath = $candidates[0].FullName
}

if (-not (Test-Path $InstallerPath -PathType Leaf)) {
    throw "Installer not found: $InstallerPath"
}

$installerItem = Get-Item $InstallerPath
$installerDir = $installerItem.DirectoryName
$hashObj = Get-FileHash -Path $installerItem.FullName -Algorithm SHA256
$hashLine = "{0}  {1}" -f $hashObj.Hash.ToLowerInvariant(), $installerItem.Name

$stageDir = if ($Version) {
    Join-Path $ArchiveDir $Version
} else {
    $ArchiveDir
}

$shaFileLocal = Join-Path $installerDir "SHA256SUMS"
Write-Host "Installer : $($installerItem.FullName)"
Write-Host "SHA-256   : $hashLine"

if ($DryRun) {
    Write-Host "[DryRun] Would write SHA256SUMS to: $shaFileLocal"
} else {
    Set-Content -Path $shaFileLocal -Value $hashLine -Encoding ascii
}

if (Test-Path "D:\") {
    if ($DryRun) {
        Write-Host "[DryRun] Would copy installer and SHA256SUMS to: $stageDir"
    } else {
        New-Item -ItemType Directory -Path $stageDir -Force | Out-Null
        Copy-Item -Path $installerItem.FullName -Destination (Join-Path $stageDir $installerItem.Name) -Force
        Copy-Item -Path $shaFileLocal -Destination (Join-Path $stageDir "SHA256SUMS") -Force
        Write-Host "Archived to: $stageDir"
    }
} else {
    Write-Warning "Archive drive D:\ not available; skipping local archive copy."
}

if ($RemoteTarget) {
    $remoteDest = $RemoteTarget.TrimEnd('/') + "/"
    if ($Version) {
        $remoteDest = $remoteDest + $Version + "/"
    }
    if ($DryRun) {
        Write-Host "[DryRun] Would run: scp `"$($installerItem.FullName)`" `"$shaFileLocal`" `"$remoteDest`""
    } else {
        & scp $installerItem.FullName $shaFileLocal $remoteDest
        if ($LASTEXITCODE -ne 0) {
            throw "scp upload failed with exit code $LASTEXITCODE"
        }
        Write-Host "Uploaded to: $remoteDest"
    }
}
