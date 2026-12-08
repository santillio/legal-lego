@echo off
chcp 65001 >nul
rem Запуск Legal Lego локально: ставит зависимости и открывает http://localhost:3000
cd /d "%~dp0"
where node >nul 2>nul || (echo Нужен Node.js 20+: https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm ci || (pause & exit /b 1)
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
call npm run dev
