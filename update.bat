@echo off
rem Update to the version in THIS folder: keeps your data, makes a backup first, then rebuilds.
cd /d "%~dp0"
call start.bat update
