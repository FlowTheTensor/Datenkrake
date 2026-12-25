@echo off
rem Holt die Lernsituationen von GitHub nach Raspberry\web\Lernsimulationen.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Lernsimulationen-aktualisieren.ps1" %*
echo.
pause
