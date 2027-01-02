@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "NODE=%~dp0node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" run.js %*
echo.
pause
