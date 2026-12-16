@echo off
powershell.exe -NoProfile -NonInteractive -File "%~dp0reload-memo-tls.ps1"
exit /b %ERRORLEVEL%
