<#
.SYNOPSIS
    Generate a self-signed X.509 v3 TLS certificate with SANs for sim-3vm or VM1 lab use on Windows.
.DESCRIPTION
    Creates fullchain.pem and privkey.pem using local OpenSSL if installed,
    falling back automatically to the alpine/openssl Docker image.
.EXAMPLE
    .\deploy\vm1-frontend\scripts\generate-self-signed-cert.ps1 -OutDir deploy\sim-3vm\certs -Domain localhost -Ip 127.0.0.1 -Force
#>
[CmdletBinding()]
param(
    [string[]]$Domain = @("localhost"),
    [string[]]$Ip = @("127.0.0.1"),
    [ValidateRange(1, 3650)]
    [int]$Days = 365,
    [string]$OutDir = "",
    [ValidateSet("ec", "rsa")]
    [string]$KeyType = "ec",
    [switch]$Force
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($OutDir)) {
    $OutDir = Join-Path (Split-Path -Parent $PSScriptRoot) "certs"
}

if (-not (Test-Path -LiteralPath $OutDir)) {
    New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}
$ResolvedOutDir = (Resolve-Path -LiteralPath $OutDir).Path
$CertFile = Join-Path $ResolvedOutDir "fullchain.pem"
$KeyFile = Join-Path $ResolvedOutDir "privkey.pem"

if (-not $Force -and ((Test-Path -LiteralPath $CertFile) -or (Test-Path -LiteralPath $KeyFile))) {
    Write-Error "Existing fullchain.pem or privkey.pem found in '$ResolvedOutDir'. Re-run with -Force to overwrite."
    exit 1
}

$cn = if ($Domain.Count -gt 0 -and -not [string]::IsNullOrWhiteSpace($Domain[0])) {
    $Domain[0]
} elseif ($Ip.Count -gt 0 -and -not [string]::IsNullOrWhiteSpace($Ip[0])) {
    $Ip[0]
} else {
    "localhost"
}

$sanLines = New-Object System.Collections.Generic.List[string]
$dnsIdx = 1
foreach ($d in $Domain) {
    if (-not [string]::IsNullOrWhiteSpace($d)) {
        $sanLines.Add("DNS.$dnsIdx = $($d.Trim())")
        $dnsIdx++
    }
}
$ipIdx = 1
foreach ($addr in $Ip) {
    if (-not [string]::IsNullOrWhiteSpace($addr)) {
        $sanLines.Add("IP.$ipIdx = $($addr.Trim())")
        $ipIdx++
    }
}
if ($sanLines.Count -eq 0) {
    $sanLines.Add("DNS.1 = localhost")
    $sanLines.Add("IP.1 = 127.0.0.1")
}

$cfgContent = @"
[req]
default_bits       = 2048
distinguished_name = dn
x509_extensions    = v3_req
prompt             = no

[dn]
O  = Personal Finance Web
OU = VM1 Edge Proxy
CN = $cn

[v3_req]
basicConstraints = critical, CA:FALSE
keyUsage         = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName   = @alt_names

[alt_names]
$($sanLines -join "`n")
"@

$tmpCfg = Join-Path $ResolvedOutDir ".openssl-san.tmp.cnf"
[System.IO.File]::WriteAllText($tmpCfg, ($cfgContent -replace "`r`n", "`n"), (New-Object System.Text.UTF8Encoding($false)))

try {
    $opensslCmd = Get-Command openssl -ErrorAction SilentlyContinue
    if ($null -ne $opensslCmd) {
        if ($KeyType -eq "ec") {
            & openssl ecparam -name prime256v1 -genkey -noout -out $KeyFile
        } else {
            & openssl genrsa -out $KeyFile 2048
        }
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

        & openssl req -new -x509 `
            -key $KeyFile `
            -out $CertFile `
            -days $Days `
            -sha256 `
            -config $tmpCfg `
            -extensions v3_req
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

        Write-Host "Generated self-signed TLS certificate (local OpenSSL):"
        Write-Host "  Cert: $CertFile"
        Write-Host "  Key:  $KeyFile"
        & openssl x509 -in $CertFile -noout -subject -dates -ext subjectAltName
    } else {
        $dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
        if ($null -eq $dockerCmd) {
            Write-Error "Neither 'openssl' nor 'docker' was found in PATH. Install OpenSSL or Docker Desktop."
            exit 1
        }
        Write-Host "Local OpenSSL not found; falling back to alpine/openssl container..."
        $keyCmd = if ($KeyType -eq "ec") {
            "openssl ecparam -name prime256v1 -genkey -noout -out /certs/privkey.pem"
        } else {
            "openssl genrsa -out /certs/privkey.pem 2048"
        }
        $shellCmd = "$keyCmd && openssl req -new -x509 -key /certs/privkey.pem -out /certs/fullchain.pem -days $Days -sha256 -config /certs/.openssl-san.tmp.cnf -extensions v3_req && openssl x509 -in /certs/fullchain.pem -noout -subject -dates -ext subjectAltName"
        & docker run --rm -v "${ResolvedOutDir}:/certs" --entrypoint sh alpine/openssl -c $shellCmd
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        Write-Host "Generated self-signed TLS certificate (alpine/openssl):"
        Write-Host "  Cert: $CertFile"
        Write-Host "  Key:  $KeyFile"
    }
} finally {
    if (Test-Path -LiteralPath $tmpCfg) {
        Remove-Item -LiteralPath $tmpCfg -Force
    }
}
