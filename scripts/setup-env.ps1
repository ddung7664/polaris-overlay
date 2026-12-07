# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.

[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

$base = "E:\polaris-build"
$dirs = @(
    "$base\mozilla-source",
    "$base\polaris-overlay",
    "$base\state",
    "$base\cargo",
    "$base\rustup",
    "$base\tmp"
)

Write-Host "[1/4] Ensuring E:\polaris-build directory structure..."
foreach ($d in $dirs) {
    New-Item -ItemType Directory -Path $d -Force | Out-Null
}

Write-Host "[2/4] Setting User environment variables to isolate caches on E:\..."
[Environment]::SetEnvironmentVariable("MOZBUILD_STATE_PATH", "$base\state", "User")
[Environment]::SetEnvironmentVariable("CARGO_HOME", "$base\cargo", "User")
[Environment]::SetEnvironmentVariable("RUSTUP_HOME", "$base\rustup", "User")

Write-Host "  MOZBUILD_STATE_PATH = $base\state"
Write-Host "  CARGO_HOME          = $base\cargo"
Write-Host "  RUSTUP_HOME         = $base\rustup"

Write-Host "[3/4] Checking required toolchains under E:\Tools..."
$vsPath = "E:\Tools\VS2022"
$mozBuildPath = "E:\Tools\mozilla-build"

if (Test-Path $vsPath) {
    Write-Host "  [OK] Visual Studio 2022 Build Tools found: $vsPath"
} else {
    Write-Warning "  [MISSING] $vsPath not found. Install VS 2022 Build Tools to E:\Tools\VS2022 (see POLARIS_SPEC.md)."
}

if (Test-Path $mozBuildPath) {
    Write-Host "  [OK] MozillaBuild found: $mozBuildPath"
} else {
    Write-Warning "  [MISSING] $mozBuildPath not found. Install MozillaBuildSetup-Latest.exe to E:\Tools\mozilla-build."
}

Write-Host "[4/4] Bitdefender exclusion checklist (add to Antivirus / ATD / Online Threat Prevention):"
Write-Host "  - E:\polaris-build"
Write-Host "  - E:\Tools\mozilla-build"
Write-Host "  - E:\Tools\VS2022"
Write-Host ""
Write-Host "Done. Restart your terminal / MozillaBuild shell so updated User environment variables take effect."
