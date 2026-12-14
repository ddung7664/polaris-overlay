# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Version,
    [string]$MozillaObjDir = "E:\polaris-build\mozilla-source\obj-x86_64-pc-windows-msvc",
    [string]$MozillaSrcDir = "E:\polaris-build\mozilla-source",
    [string]$KeyDbDir = "E:\polaris-keys\nssdb",
    [string]$CertName = "polaris-mar-primary",
    [string]$CertDerPath = "",
    [string]$MarChannelId = "polaris-release",
    [string]$PrimaryBaseUrl = "https://updates.arenstudio.net",
    [string]$GitHubRepo = "ddung7664/polaris-overlay",
    [string]$ArchiveDir = "D:\polaris-archive",
    [string]$PreviousVersionDir = "",
    [string]$PreviousBuildId = "",
    [string]$RemoteTarget = "",
    [switch]$PublishGitHub,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

if ($Version -notmatch '^[0-9A-Za-z._-]+$') {
    throw "Invalid -Version format: $Version"
}
if ($PreviousBuildId -and $PreviousBuildId -notmatch '^[0-9]{8,20}$') {
    throw "Invalid -PreviousBuildId format: $PreviousBuildId"
}

$distBin = Join-Path $MozillaObjDir "dist\bin"
$koStageDir = Join-Path $MozillaObjDir "dist\l10n-stage\polaris"
$enPackageDir = Join-Path $MozillaObjDir "dist\polaris"
$packageDir = if (Test-Path (Join-Path $koStageDir "precomplete")) {
    $koStageDir
} else {
    $enPackageDir
}
if (-not (Test-Path (Join-Path $packageDir "precomplete"))) {
    throw "Packaged directory with 'precomplete' not found at $packageDir. Run './mach package' and './mach installers-ko' first."
}
$appIniPath = Join-Path $packageDir "application.ini"
$signmarExe = Join-Path $distBin "signmar.exe"
$marExe = $signmarExe

foreach ($req in @($appIniPath, $signmarExe)) {
    if (-not (Test-Path $req)) {
        throw "Required build artifact missing: $req"
    }
}

# Guard against accidentally shipping private 0009 presets inside omni.ja
$omniJaPath = Join-Path $packageDir "omni.ja"
if (Test-Path $omniJaPath) {
    $leakFound = & python -c "import base64, pathlib, re; pat = base64.b64decode('bmF2ZXJjZG58YWthbWFpemVkfGltYXNka3xzZW9yYWtzYW58YWQtcG9sbGluZ3xnbGl2ZS1jbGlw'); data = pathlib.Path(r'$omniJaPath').read_bytes(); m = re.search(pat, data, re.I); print(m.group(0).decode('ascii', 'ignore') if m else '')"
    if ($leakFound) {
        throw "ABORT: Private preset keyword '$leakFound' detected inside $omniJaPath! Revert 0009 before publishing."
    }
}

if (-not $CertDerPath) {
    $CertDerPath = Join-Path (Split-Path -Parent $PSScriptRoot) "branding\polaris\certs\release_primary.der"
}
if (-not (Test-Path $CertDerPath)) {
    throw "Verification DER certificate not found: $CertDerPath"
}

if (-not (Test-Path (Join-Path $KeyDbDir "key4.db"))) {
    throw "MAR signing NSS DB not found at $KeyDbDir. Run scripts/generate-mar-keys.ps1 first."
}

$iniLines = Get-Content -Path $appIniPath
$appVersion = ($iniLines | Where-Object { $_ -match '^Version=(.+)$' } | ForEach-Object { $Matches[1] } | Select-Object -First 1)
$buildId = ($iniLines | Where-Object { $_ -match '^BuildID=(.+)$' } | ForEach-Object { $Matches[1] } | Select-Object -First 1)
if (-not $appVersion -or -not $buildId) {
    throw "Could not parse Version / BuildID from $appIniPath"
}

# Verify compiled binary (polaris.exe) contains the same BuildID as application.ini to prevent infinite update loops
$polarisExePkg = Join-Path $packageDir "polaris.exe"
if (Test-Path $polarisExePkg) {
    $hasCompiledBuildId = & python -c "import pathlib; print('1' if b'$buildId' in pathlib.Path(r'$polarisExePkg').read_bytes() else '0')"
    if ($hasCompiledBuildId.Trim() -ne "1") {
        throw "ABORT: polaris.exe binary does not contain BuildID '$buildId' from application.ini! Run './mach build' (not only 'faster') before publishing."
    }
}

$outRoot = Join-Path (Split-Path -Parent $PSScriptRoot) "dist\updates\v$Version"
$stageDir = Join-Path $outRoot "stage"
New-Item -ItemType Directory -Path $outRoot -Force | Out-Null
New-Item -ItemType Directory -Path $stageDir -Force | Out-Null

$completeMarName = "polaris-$Version-win64.complete.mar"
$completeMarUnsigned = Join-Path $stageDir "$completeMarName.unsigned"
$completeMarSigned = Join-Path $outRoot $completeMarName

function Convert-ToMsysPath([string]$winPath) {
    $full = [System.IO.Path]::GetFullPath($winPath)
    if ($full -match '^([A-Za-z]):\\(.*)$') {
        $drive = $Matches[1].ToLowerInvariant()
        $rest = $Matches[2] -replace '\\', '/'
        return "/$drive/$rest"
    }
    return ($full -replace '\\', '/')
}

$bashExe = "E:\Tools\mozilla-build\msys2\usr\bin\bash.exe"
$msysSrc = Convert-ToMsysPath $MozillaSrcDir
$msysBin = Convert-ToMsysPath $distBin
$msysDistPkg = Convert-ToMsysPath $packageDir
$msysUnsigned = Convert-ToMsysPath $completeMarUnsigned

Write-Host "Building Complete MAR for Polaris v$Version (appVersion=$appVersion, buildID=$buildId)..."
if (-not $DryRun) {
    $cmd = "export PATH=`"${msysBin}:`$PATH`" MAR=`"$msysBin/signmar.exe`" MAR_CHANNEL_ID=`"$MarChannelId`" MOZ_PRODUCT_VERSION=`"$appVersion`" && cd `"$msysSrc`" && bash tools/update-packaging/make_full_update.sh `"$msysUnsigned`" `"$msysDistPkg`""
    & $bashExe -lc $cmd
    if ($LASTEXITCODE -ne 0) {
        throw "make_full_update.sh failed with exit code $LASTEXITCODE"
    }

    $env:PATH = "$distBin;$env:PATH"
    & $signmarExe -d "sql:$KeyDbDir" -n $CertName -s $completeMarUnsigned $completeMarSigned
    if ($LASTEXITCODE -ne 0) { throw "signmar signing failed for $completeMarName" }

    & $signmarExe -D $CertDerPath -v $completeMarSigned
    if ($LASTEXITCODE -ne 0) { throw "signmar verification failed for $completeMarName" }
}

$partialEntry = $null
if ($PreviousVersionDir -and $PreviousBuildId) {
    if (-not (Test-Path $PreviousVersionDir)) {
        throw "PreviousVersionDir not found: $PreviousVersionDir"
    }
    $partialMarName = "polaris-$PreviousBuildId-to-$Version-win64.partial.mar"
    $partialUnsigned = Join-Path $stageDir "$partialMarName.unsigned"
    $partialSigned = Join-Path $outRoot $partialMarName
    $msysPrev = Convert-ToMsysPath $PreviousVersionDir
    $msysPartUnsigned = Convert-ToMsysPath $partialUnsigned

    Write-Host "Building Partial MAR from buildID=$PreviousBuildId..."
    if (-not $DryRun) {
        $cmd = "export PATH=`"${msysBin}:`$PATH`" MAR=`"$msysBin/signmar.exe`" MAR_CHANNEL_ID=`"$MarChannelId`" MOZ_PRODUCT_VERSION=`"$appVersion`" && cd `"$msysSrc`" && bash tools/update-packaging/make_incremental_update.sh `"$msysPartUnsigned`" `"$msysPrev`" `"$msysDistPkg`""
        & $bashExe -lc $cmd
        if ($LASTEXITCODE -ne 0) { throw "make_incremental_update.sh failed" }

        & $signmarExe -d "sql:$KeyDbDir" -n $CertName -s $partialUnsigned $partialSigned
        if ($LASTEXITCODE -ne 0) { throw "signmar signing failed for $partialMarName" }

        & $signmarExe -D $CertDerPath -v $partialSigned
        if ($LASTEXITCODE -ne 0) { throw "signmar verification failed for $partialMarName" }

        $pHash = (Get-FileHash -Path $partialSigned -Algorithm SHA512).Hash.ToLowerInvariant()
        $pSize = (Get-Item $partialSigned).Length
        $partialEntry = [ordered]@{
            fromBuildId = $PreviousBuildId
            fileName    = $partialMarName
            sha512      = $pHash
            size        = $pSize
        }
    }
}

Remove-Item -Path $stageDir -Recurse -Force -ErrorAction SilentlyContinue

if (-not $DryRun) {
    $cHash = (Get-FileHash -Path $completeMarSigned -Algorithm SHA512).Hash.ToLowerInvariant()
    $cSize = (Get-Item $completeMarSigned).Length

    $ghBase = "https://github.com/$GitHubRepo/releases/download/v$Version"
    $detailsUrl = "https://github.com/$GitHubRepo/releases/tag/v$Version"

    $fallbackXml = @"
<?xml version="1.0" encoding="utf-8"?>
<updates>
  <update type="minor" displayVersion="$Version" appVersion="$appVersion" platformVersion="$appVersion" buildID="$buildId" detailsURL="$detailsUrl">
    <patch type="complete" URL="$ghBase/$completeMarName" hashFunction="sha512" hashValue="$cHash" size="$cSize"/>
  </update>
</updates>
"@
    $fallbackXmlPath = Join-Path $outRoot "update-WINNT_x86_64-msvc.xml"
    $fallbackXmlX64Path = Join-Path $outRoot "update-WINNT_x86_64-msvc-x64.xml"
    [System.IO.File]::WriteAllText($fallbackXmlPath, $fallbackXml, [System.Text.UTF8Encoding]::new($false))
    [System.IO.File]::WriteAllText($fallbackXmlX64Path, $fallbackXml, [System.Text.UTF8Encoding]::new($false))

    $manifestDir = Join-Path $outRoot "metadata"
    New-Item -ItemType Directory -Path $manifestDir -Force | Out-Null
    $releasesJsonPath = Join-Path $manifestDir "releases.json"
    $releaseObj = [ordered]@{
        target          = "WINNT_x86_64-msvc"
        displayVersion  = $Version
        appVersion      = $appVersion
        platformVersion = $appVersion
        buildID         = $buildId
        type            = "minor"
        detailsURL      = $detailsUrl
        complete        = [ordered]@{
            fileName = $completeMarName
            sha512   = $cHash
            size     = $cSize
        }
    }
    if ($partialEntry) {
        $releaseObj["partials"] = @($partialEntry)
    }
    $existingReleases = @()
    if ($RemoteTarget) {
        $tmpExisting = Join-Path $manifestDir "releases.remote.json"
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = "Continue"
            & scp -q -- "$($RemoteTarget.TrimEnd('/'))/metadata/releases.json" $tmpExisting 2>$null
            $scpExit = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prevEap
        }
        if ($scpExit -eq 0 -and (Test-Path $tmpExisting)) {
            try {
                $parsed = Get-Content -Path $tmpExisting -Raw | ConvertFrom-Json
                if ($parsed.releases) {
                    $existingReleases = @($parsed.releases | Where-Object {
                        -not ($_.target -eq $releaseObj.target -and $_.buildID -eq $releaseObj.buildID)
                    })
                }
            } catch {}
            Remove-Item -Path $tmpExisting -Force -ErrorAction SilentlyContinue
        }
    }
    $allReleases = @($existingReleases) + @($releaseObj)
    $manifest = [ordered]@{ releases = $allReleases }
    $jsonOut = $manifest | ConvertTo-Json -Depth 6
    [System.IO.File]::WriteAllText($releasesJsonPath, $jsonOut, [System.Text.UTF8Encoding]::new($false))

    Write-Host "Generated:"
    Write-Host "  Complete MAR : $completeMarSigned ($cSize bytes)"
    Write-Host "  Fallback XML : $fallbackXmlPath"
    Write-Host "  Manifest JSON: $releasesJsonPath"

    $archiveRoot = [System.IO.Path]::GetPathRoot($ArchiveDir)
    if ($archiveRoot -and (Test-Path $archiveRoot)) {
        $snapDir = Join-Path $ArchiveDir "v$Version\polaris"
        New-Item -ItemType Directory -Path $snapDir -Force | Out-Null
        Copy-Item -Path (Join-Path $packageDir "*") -Destination $snapDir -Recurse -Force
        Write-Host "Archived dist/polaris snapshot for future partial MARs: $snapDir"
    }

    $installerCandidate = @(
        Get-ChildItem -Path (Join-Path $MozillaObjDir "dist") -Filter "polaris-*.ko.*.installer.exe" -File -ErrorAction SilentlyContinue
        Get-ChildItem -Path (Join-Path $MozillaObjDir "dist\install\sea") -Filter "polaris-*.ko.*.installer.exe" -File -ErrorAction SilentlyContinue
    ) | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $installerCandidate) {
        $installerCandidate = @(
            Get-ChildItem -Path (Join-Path $MozillaObjDir "dist") -Filter "polaris-*.installer.exe" -File -ErrorAction SilentlyContinue
            Get-ChildItem -Path (Join-Path $MozillaObjDir "dist\install\sea") -Filter "polaris-*.installer.exe" -File -ErrorAction SilentlyContinue
        ) | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    }

    $installerRenamed = $null
    if ($installerCandidate) {
        $installerOutName = if ($installerCandidate.Name -match '\.ko\.') {
            "polaris-$Version-win64-ko.installer.exe"
        } else {
            "polaris-$Version-win64.installer.exe"
        }
        $installerRenamed = Join-Path $outRoot $installerOutName
        Copy-Item -Path $installerCandidate.FullName -Destination $installerRenamed -Force
        Write-Host "  Installer    : $installerRenamed"
    }

    if ($RemoteTarget) {
        $baseRemote = $RemoteTarget.TrimEnd('/')
        if ($baseRemote -match '^([^:]+):(.+)$') {
            $remoteHost = $Matches[1]
            $remotePath = $Matches[2].TrimEnd('/')
            if ($remotePath -notmatch '^[A-Za-z0-9/_.-]+$' -or $remotePath.Contains("..")) {
                throw "Unsafe remote path: $remotePath"
            }
            & ssh $remoteHost "mkdir -p '$remotePath/v$Version' '$remotePath/metadata'"
            if ($LASTEXITCODE -ne 0) { throw "ssh mkdir failed on $remoteHost" }
        }
        $filesToUpload = @($completeMarSigned)
        if ($partialEntry) {
            $filesToUpload += (Join-Path $outRoot $partialEntry.fileName)
        }
        if ($installerRenamed) {
            $filesToUpload += $installerRenamed
        }
        & scp -- @filesToUpload "$baseRemote/v$Version/"
        if ($LASTEXITCODE -ne 0) { throw "scp MAR upload failed" }
        & scp -- $releasesJsonPath "$baseRemote/metadata/releases.json"
        if ($LASTEXITCODE -ne 0) { throw "scp releases.json upload failed" }
        Write-Host "Uploaded to Rocky/Xpenology: $baseRemote"
    }

    if ($PublishGitHub) {
        $ghFiles = @($completeMarSigned, $fallbackXmlPath)
        if ($partialEntry) {
            $ghFiles += (Join-Path $outRoot $partialEntry.fileName)
        }
        if ($installerRenamed) {
            $ghFiles += $installerRenamed
        }
        & gh release upload "v$Version" @ghFiles --repo $GitHubRepo --clobber
        if ($LASTEXITCODE -ne 0) {
            Write-Host "Release v$Version not found; creating..."
            $extraArgs = @()
            if ($Version -match '-') {
                $extraArgs += "--prerelease"
            }
            & gh release create "v$Version" @ghFiles --repo $GitHubRepo --title "Polaris v$Version" --notes "Polaris v$Version release" @extraArgs
            if ($LASTEXITCODE -ne 0) { throw "gh release create failed" }
        }
        # Always update the fixed fallback channel tag so prereleases never 404 on /releases/latest
        & gh release upload "update-channel-release" $fallbackXmlPath $fallbackXmlX64Path --repo $GitHubRepo --clobber
        if ($LASTEXITCODE -ne 0) {
            & gh release create "update-channel-release" $fallbackXmlPath $fallbackXmlX64Path --repo $GitHubRepo --title "Polaris Update Channel (Release Fallback)" --notes "Automated fallback update metadata for Polaris."
            if ($LASTEXITCODE -ne 0) { throw "gh fallback channel update failed" }
        }
        Write-Host "Published fallback artifacts to GitHub Releases: v$Version + update-channel-release"
    }
}
