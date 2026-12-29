@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe py -3.12 -m venv .venv
if errorlevel 1 goto fail
.venv\Scripts\python.exe -m pip install -q --disable-pip-version-check -r requirements-try.txt
if errorlevel 1 goto fail
.venv\Scripts\python.exe try_web.py
pause
exit /b
:fail
echo Python 3.12 va internet kerak.
pause
