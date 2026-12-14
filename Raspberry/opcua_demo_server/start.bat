@echo off
rem Startet den OPC-UA-Demo-Server ohne Docker (Windows).
rem Beim ersten Start wird eine virtuelle Umgebung .venv angelegt.
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  echo Richte Python-Umgebung ein, einmalig ...
  python -m venv .venv || goto fehler
  .venv\Scripts\python.exe -m pip install --quiet --upgrade pip
  .venv\Scripts\python.exe -m pip install --quiet -r requirements.txt || goto fehler
)
.venv\Scripts\python.exe server.py %*
pause
exit /b
:fehler
echo Python 3.10 oder neuer wird benoetigt: https://www.python.org/downloads/
pause
