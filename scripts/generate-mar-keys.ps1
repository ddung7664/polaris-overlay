# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

[CmdletBinding()]
param(
    [string]$KeyDir = "E:\polaris-keys",
    [string]$CertsOutDir = "",
    [string]$OpenSslPath = "E:\Tools\mozilla-build\msys2\usr\bin\openssl.exe",
    [string]$MozillaObjDir = "E:\polaris-build\mozilla-source\obj-x86_64-pc-windows-msvc",
    [int]$Days = 3650,
    [switch]$Force
)

$ErrorActionPreference = "Stop"

if (-not $CertsOutDir) {
    $CertsOutDir = Join-Path (Split-Path -Parent $PSScriptRoot) "branding\polaris\certs"
}

if (-not (Test-Path $OpenSslPath)) {
    $cmd = Get-Command openssl -ErrorAction SilentlyContinue
    if ($cmd) {
        $OpenSslPath = $cmd.Source
    } else {
        throw "OpenSSL not found at $OpenSslPath"
    }
}

$certUtil = Join-Path $MozillaObjDir "dist\bin\certutil.exe"
$pk12Util = Join-Path $MozillaObjDir "dist\bin\pk12util.exe"
if (-not (Test-Path $certUtil) -or -not (Test-Path $pk12Util)) {
    throw "certutil.exe or pk12util.exe not found under $MozillaObjDir\dist\bin\. Build Gecko first or pass -MozillaObjDir."
}

$nssDbDir = Join-Path $KeyDir "nssdb"
$primaryDer = Join-Path $CertsOutDir "release_primary.der"
$secondaryDer = Join-Path $CertsOutDir "release_secondary.der"

if (-not $Force -and ((Test-Path $primaryDer) -or (Test-Path $secondaryDer) -or (Test-Path (Join-Path $nssDbDir "key4.db")))) {
    throw "Existing MAR keys or certificates found. Pass -Force only if you intentionally want to rotate/overwrite them."
}

New-Item -ItemType Directory -Path $KeyDir -Force | Out-Null
New-Item -ItemType Directory -Path $nssDbDir -Force | Out-Null
New-Item -ItemType Directory -Path $CertsOutDir -Force | Out-Null

$env:PATH = "$(Join-Path $MozillaObjDir 'dist\bin');$env:PATH"

$extConfig = Join-Path $KeyDir "mar-ext.cnf"
@"
[req]
distinguished_name = req_dn
x509_extensions = v3_mar
prompt = no

[req_dn]
O = ArenStudio
OU = Project Polaris
CN = Polaris MAR Signing

[v3_mar]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature
extendedKeyUsage = codeSigning
subjectKeyIdentifier = hash
"@ | Set-Content -Path $extConfig -Encoding ascii

$env:OPENSSL_CONF = $extConfig

if ($Force) {
    Remove-Item -Path (Join-Path $nssDbDir "cert9.db"), (Join-Path $nssDbDir "key4.db"), (Join-Path $nssDbDir "pkcs11.txt") -Force -ErrorAction SilentlyContinue
}

$emptyPwFile = Join-Path $KeyDir "empty.pw"
[System.IO.File]::WriteAllText($emptyPwFile, "`n")

& $certUtil -N -d "sql:$nssDbDir" -f $emptyPwFile
if ($LASTEXITCODE -ne 0) {
    throw "certutil -N failed with exit code $LASTEXITCODE"
}

$specs = @(
    @{ Name = "polaris-mar-primary"; Base = "primary"; DerOut = $primaryDer; Cn = "Polaris MAR Primary" },
    @{ Name = "polaris-mar-secondary"; Base = "secondary"; DerOut = $secondaryDer; Cn = "Polaris MAR Secondary" }
)

foreach ($spec in $specs) {
    $keyFile = Join-Path $KeyDir "$($spec.Base).key"
    $crtFile = Join-Path $KeyDir "$($spec.Base).crt"
    $p12File = Join-Path $KeyDir "$($spec.Base).p12"

    & $OpenSslPath genrsa -out $keyFile 4096 2>$null
    if ($LASTEXITCODE -ne 0) { throw "openssl genrsa failed for $($spec.Base)" }

    & $OpenSslPath req -new -x509 -sha256 -key $keyFile -out $crtFile -days $Days -config $extConfig -subj "/O=ArenStudio/OU=Project Polaris/CN=$($spec.Cn)" 2>$null
    if ($LASTEXITCODE -ne 0) { throw "openssl req failed for $($spec.Base)" }

    & $OpenSslPath x509 -in $crtFile -outform DER -out $spec.DerOut 2>$null
    if ($LASTEXITCODE -ne 0) { throw "openssl x509 DER export failed for $($spec.Base)" }

    & $OpenSslPath pkcs12 -export -out $p12File -inkey $keyFile -in $crtFile -name $spec.Name -passout "file:$emptyPwFile" 2>$null
    if ($LASTEXITCODE -ne 0) { throw "openssl pkcs12 failed for $($spec.Base)" }

    & $pk12Util -i $p12File -d "sql:$nssDbDir" -k $emptyPwFile -w $emptyPwFile
    if ($LASTEXITCODE -ne 0) { throw "pk12util failed for $($spec.Base)" }
}

Remove-Item -Path $extConfig, $emptyPwFile -Force -ErrorAction SilentlyContinue

Write-Host "MAR signing keys generated successfully:"
Write-Host "  Private NSS DB : $nssDbDir"
Write-Host "  Primary DER    : $primaryDer"
Write-Host "  Secondary DER  : $secondaryDer"
& $certUtil -L -d "sql:$nssDbDir"
