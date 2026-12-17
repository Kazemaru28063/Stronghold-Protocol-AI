@echo off
setlocal
set "NODE_OPTIONS="
if not exist "%~dp0tools\python\python.exe" goto thin
"%~dp0tools\python\python.exe" -B -X utf8 "%~dp0install.py" %*
goto done
:thin
python -B -X utf8 "%~dp0install.py" %*
:done
set "code=%errorlevel%"
if "%~1"=="" pause
exit /b %code%
