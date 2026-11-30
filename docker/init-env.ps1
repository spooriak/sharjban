# Creates .env from .env.docker.example on first run (Windows). Generates random secrets and asks for
# the owner's mobile and password.
param([string]$Mode = "local")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
if (Test-Path ".env") { exit 0 }
function New-Secret { $b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); ($b | ForEach-Object { $_.ToString("x2") }) -join "" }
$text = [IO.File]::ReadAllText("$PWD\.env.docker.example", [Text.Encoding]::UTF8)
while ($text.Contains("__GENERATE__")) { $i = $text.IndexOf("__GENERATE__"); $text = $text.Substring(0, $i) + (New-Secret) + $text.Substring($i + 12) }
Write-Host ""
Write-Host "=== Sharjban first-time setup ===" -ForegroundColor Cyan
do { $mobile = Read-Host "Owner mobile number (e.g. 09121234567)" } until ($mobile -match '^09\d{9}$')
do { $pass = Read-Host "Owner password (at least 8 characters)" } until ($pass.Length -ge 8)
$text = $text -replace '(?m)^BOOTSTRAP_ADMIN_MOBILE=.*$', "BOOTSTRAP_ADMIN_MOBILE=$mobile"
$text = $text -replace '(?m)^BOOTSTRAP_ADMIN_PASSWORD=.*$', "BOOTSTRAP_ADMIN_PASSWORD=$pass"
$text = $text -replace '(?m)^PLATFORM_ADMIN_MOBILES=.*$', "PLATFORM_ADMIN_MOBILES=$mobile"
if ($Mode -eq "server") {
  $domain = Read-Host "Domain (e.g. sharj.tarhulu.com)"
  $email = Read-Host "Email for the HTTPS certificate"
  $text = $text -replace '(?m)^APP_URL=.*$', "APP_URL=https://$domain"
  $text = $text -replace '(?m)^NEXT_PUBLIC_APP_URL=.*$', "NEXT_PUBLIC_APP_URL=https://$domain"
  $text = $text -replace '(?m)^DOMAIN=.*$', "DOMAIN=$domain"
  $text = $text -replace '(?m)^ACME_EMAIL=.*$', "ACME_EMAIL=$email"
  $text = $text -replace '(?m)^DEMO_DATA=.*$', "DEMO_DATA=false"
}
[IO.File]::WriteAllText("$PWD\.env", $text, (New-Object System.Text.UTF8Encoding($false)))
Write-Host ".env created. Keep it private (it contains your secret keys)." -ForegroundColor Green
