@echo off
rem Builds a new version and copies it to the LAN release folder (see docs/deploy.md).
cd /d "%~dp0"
call npm run release
pause
