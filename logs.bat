@echo off
cd /d "%~dp0"
docker compose logs --tail 200 app db
pause
