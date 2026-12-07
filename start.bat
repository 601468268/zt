@echo off
rem ZhangTao fullstack project launcher
rem student 24001010104, port 104
rem flow: kill old node -> install deps if missing -> start node in background -> poll until up -> launch Edge -> exit
chcp 65001 >nul 2>&1

rem -- Kill any existing backend on port 104
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":104 " ^| findstr "LISTENING"') do (
  echo [zhangtao] Port 104 occupied by PID %%a - stopping...
  taskkill /F /PID %%a >nul 2>&1
  timeout /t 2 /nobreak >nul
)

cd /d "%~dp0backend"

if not exist node_modules (
  echo [zhangtao] Installing dependencies via cnpm...
  call cnpm i express cors mysql2 dotenv multer pdf-parse xlsx
  if errorlevel 1 (
    echo [zhangtao] cnpm failed, falling back to npm...
    call npm i express cors mysql2 dotenv multer pdf-parse xlsx
  )
)

rem -- Init database tables if empty (idempotent)
echo [zhangtao] Checking database...
node scripts\zhangtao_init_db.js

echo [zhangtao] Starting backend on http://localhost:104 ...

set "ZT_LOG=%temp%\zhangtao_backend.log"
if exist "%ZT_LOG%" del /q "%ZT_LOG%"

rem -- Start node ONCE, in background, logs redirected to file
start "ZhangTao Backend" /B cmd /c "node app.js > "%ZT_LOG%" 2>&1"

rem -- Poll every 0.5s for up to 30s until backend responds
set "WAITED=0"
:poll
if %WAITED% GEQ 60 goto :poll_timeout
curl.exe -s -o NUL http://localhost:104/api/health >nul 2>&1
if %errorlevel% EQU 0 goto :up
timeout /t 1 /nobreak >nul
set /a WAITED+=1
goto :poll

:poll_timeout
echo [zhangtao] Backend did not respond in time. See log: %ZT_LOG%
type "%ZT_LOG%"
pause
exit /b 1

:up
echo [zhangtao] Backend is up.
echo [zhangtao] Opening browser (independent Edge profile to allow port 104)...
start "" msedge.exe --explicitly-allowed-ports=104 --user-data-dir="%temp%\zhangtao_edge_profile" http://localhost:104/
exit /b 0
