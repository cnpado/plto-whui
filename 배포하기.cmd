@echo off
rem Builds a new version and publishes it as a GitHub release (see docs/deploy.md).
cd /d "%~dp0"
call npm run release
pause
