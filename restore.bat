@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Restores the newest backups\db-*.dump and backups\files-*.tgz (or the files given as arguments).
set DB=%1
set FILES=%2
if "%DB%"=="" for /f "delims=" %%f in ('dir /b /o-d backups\db-*.dump 2^>nul') do if not defined DB set DB=%%f
if "%FILES%"=="" for /f "delims=" %%f in ('dir /b /o-d backups\files-*.tgz 2^>nul') do if not defined FILES set FILES=%%f
if "%DB%"=="" (echo [!] No backups\db-*.dump found. & pause & exit /b 1)
echo This REPLACES all current data with: %DB% %FILES%
set /p OK=Type YES to continue: 
if /i not "%OK%"=="YES" exit /b 0
docker compose up -d db
docker compose stop app
docker compose exec -T db pg_restore -U sharjban -d sharjban --clean --if-exists --no-owner /backups/%DB% || echo [i] pg_restore reported warnings (usually harmless).
if not "%FILES%"=="" docker compose run --rm --no-deps app sh -c "rm -rf /data/storage && tar xzf /backups/%FILES% -C /data"
docker compose up -d app
echo Restore finished. Open http://localhost:3000
pause
