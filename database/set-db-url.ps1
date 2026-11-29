# Securely configures DATABASE_URL in .env without echoing or logging your PostgreSQL password.
param(
    [string]$DbUser = "postgres",
    [string]$DbHost = "localhost",
    [int]$DbPort = 5432,
    [string]$DbName = "pulsefleet"
)

$ErrorActionPreference = "Stop"
$rootDir = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $rootDir ".env"
$examplePath = Join-Path $rootDir ".env.example"

if (-not (Test-Path $envPath)) {
    Copy-Item $examplePath $envPath
}

$securePwd = Read-Host "Enter PostgreSQL password for user '$DbUser' on ${DbHost}:${DbPort}" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePwd)
try {
    $plainPwd = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    $encodedUser = [System.Uri]::EscapeDataString($DbUser)
    $encodedPwd = [System.Uri]::EscapeDataString($plainPwd)
    $dbUrl = "postgresql://${encodedUser}:${encodedPwd}@${DbHost}:${DbPort}/${DbName}?schema=public"

    $lines = Get-Content $envPath
    $updated = $false
    $newLines = foreach ($line in $lines) {
        if ($line -match '^DATABASE_URL=') {
            $updated = $true
            "DATABASE_URL=""$dbUrl"""
        } else {
            $line
        }
    }
    if (-not $updated) {
        $newLines += "DATABASE_URL=""$dbUrl"""
    }
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllLines($envPath, $newLines, $utf8NoBom)
    Write-Host "Updated DATABASE_URL in .env safely (password hidden)." -ForegroundColor Green
} finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    $plainPwd = $null
}
