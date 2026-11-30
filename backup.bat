@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist backups mkdir backups
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmm"') do set TS=%%i
echo Backing up database and files to backups\ ...
docker compose exec -T db pg_dump -U sharjban -Fc -f /backups/db-%TS%.dump sharjban || (echo [!] Database backup failed. Is the app running? & pause & exit /b 1)
docker compose exec -T app sh -c "tar czf /backups/files-%TS%.tgz -C /data storage" || (echo [!] Files backup failed. & pause & exit /b 1)
echo Done:
echo   backups\db-%TS%.dump
echo   backups\files-%TS%.tgz
echo Copy BOTH files (and your .env) to move this installation to a server.
pause
