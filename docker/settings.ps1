# Keeps the installation's settings file (.env) safe when the folder is moved or replaced by a new version.
#   ensure : make sure .env exists (restore the saved copy, or ask for the old folder, or first-time setup)
#   save   : keep a copy of .env in %USERPROFILE%\Sharjban\ (private to this Windows user)
param([string]$Action = "ensure", [string]$Mode = "local")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$SafeDir = Join-Path $env:USERPROFILE "Sharjban"
$SafeEnv = Join-Path $SafeDir ".env"

function Test-EnvFile([string]$path) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return $false }
  # .NET resolves relative paths against the process directory, not the PowerShell location.
  $t = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
  return ($t -match '(?m)^POSTGRES_PASSWORD=.+$') -and -not ($t -match '__GENERATE__')
}

if ($Action -eq "save") {
  if (Test-EnvFile ".env") {
    New-Item -ItemType Directory -Force -Path $SafeDir | Out-Null
    Copy-Item -LiteralPath ".env" -Destination $SafeEnv -Force
  }
  exit 0
}

if (Test-Path ".env") { exit 0 }

# 1) A copy saved by an earlier start (version 1.4.0 and later).
if (Test-EnvFile $SafeEnv) {
  Copy-Item -LiteralPath $SafeEnv -Destination ".env"
  Write-Host "Your previous settings were restored (from $SafeEnv)." -ForegroundColor Green
  exit 0
}

# 2) Data already exists in Docker but no settings: never create new secrets (the database would refuse them).
# (through cmd: Windows PowerShell 5.1 turns redirected stderr of native tools into errors)
cmd /c "docker volume inspect sharjban_db_data >nul 2>nul"
if ($LASTEXITCODE -eq 0) {
  Write-Host ""
  Write-Host "=== Your existing Sharjban data was found, but this folder has no settings file (.env) ===" -ForegroundColor Yellow
  Write-Host "Drag your OLD Sharjban folder (or its .env file) into this window, then press Enter."
  while ($true) {
    $p = (Read-Host "Old folder").Trim().Trim('"').Trim("'").Trim()
    if ($p -eq "") { continue }
    $candidate = if (Test-Path -LiteralPath $p -PathType Container) { Join-Path $p ".env" } else { $p }
    if (Test-EnvFile $candidate) {
      Copy-Item -LiteralPath $candidate -Destination ".env"
      $oldBackups = Join-Path (Split-Path -Parent $candidate) "backups"
      if ((Test-Path -LiteralPath $oldBackups) -and ((Resolve-Path $oldBackups).Path -ne (Join-Path $PWD "backups"))) {
        New-Item -ItemType Directory -Force -Path "backups" | Out-Null
        Copy-Item -Path (Join-Path $oldBackups "*") -Destination "backups" -Force -ErrorAction SilentlyContinue
      }
      Write-Host "Settings copied. Old backups were copied too." -ForegroundColor Green
      exit 0
    }
    Write-Host "No settings file (.env) found there. Try again (the folder that has start.bat and .env)." -ForegroundColor Red
  }
}

# 3) Brand-new installation.
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "init-env.ps1") -Mode $Mode
exit $LASTEXITCODE
