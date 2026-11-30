@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Sharjban - starting with Docker...
where docker >nul 2>nul || (echo  [!] Docker Desktop is not installed. Install it from docker.com and run this file again. & pause & exit /b 1)
docker info >nul 2>nul || (echo  [!] Docker Desktop is not running. Open Docker Desktop, wait until it says "Engine running", then run this file again. & pause & exit /b 1)
powershell -NoProfile -ExecutionPolicy Bypass -File docker\settings.ps1 ensure || (pause & exit /b 1)
if not exist backups mkdir backups
if /i "%~1"=="update" call :backup
echo  Building and starting (the first time, and after an update, this takes several minutes)...
docker compose up -d --build || (echo  [!] Start failed. See the messages above. & pause & exit /b 1)
echo  Waiting for the application...
powershell -NoProfile -Command "for($i=0;$i -lt 90;$i++){try{$r=Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/health -TimeoutSec 3; if($r.StatusCode -eq 200){Write-Host ('  Version: ' + ($r.Content | ConvertFrom-Json).version); exit 0}}catch{}; Start-Sleep 2}; exit 1" && (
  powershell -NoProfile -ExecutionPolicy Bypass -File docker\settings.ps1 save
  echo  Ready: http://localhost:3000
  start http://localhost:3000/login
) || echo  [!] The app did not answer yet. Run logs.bat to see what is happening.
pause
exit /b 0

:backup
rem Safety copy before updating (only when the previous version is running).
docker compose ps --status running --services 2>nul | findstr /x "db" >nul || (echo  No running installation to back up - continuing. & exit /b 0)
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmm"') do set TS=%%i
echo  Backing up before the update to backups\ ...
rem Written through stdout so the files land in THIS folder even if the running version lives elsewhere.
docker compose exec -T db pg_dump -U sharjban -Fc sharjban > backups\before-update-%TS%.dump || (echo  [!] Backup failed - update stopped so nothing is lost. & pause & exit 1)
docker compose exec -T app tar czf - -C /data storage > backups\before-update-files-%TS%.tgz 2>nul
echo  Backup done: backups\before-update-%TS%.dump
exit /b 0
