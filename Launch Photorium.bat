@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Photorium Studio - Launching...
color 0B

echo ========================================================
echo        PHOTORIUM STUDIO - PRO DESKTOP LAUNCHER
echo ========================================================
echo.

:: 1. Verify Node.js environment
where node >nul 2>nul
if %errorlevel% neq 0 goto NODE_MISSING

echo [1/3] Node.js environment detected.
goto CHECK_DEPS

:NODE_MISSING
echo.
echo [ERROR] Node.js 18+ was not found in PATH!
echo Please install Node.js LTS from https://nodejs.org/ and launch again.
echo.
pause
exit /b 1

:CHECK_DEPS
if exist "node_modules" goto DEPS_OK
echo [1/3] Installing studio dependencies for first launch. Please wait...
call npm install --legacy-peer-deps --include=optional --no-fund --no-audit
if %errorlevel% equ 0 goto DEPS_OK

echo [WARNING] Standard install had an issue. Clearing cache and retrying...
call npm cache clean --force >nul 2>nul
call npm install --legacy-peer-deps --include=optional --force --no-fund --no-audit
if %errorlevel% equ 0 goto DEPS_OK

echo.
echo [ERROR] Dependency installation failed.
echo Please review the error log above or run: npm install --legacy-peer-deps
echo.
pause
exit /b 1

:DEPS_OK
echo [1/3] Local dependencies verified.

if not exist ".env" if exist ".env.example" copy /Y ".env.example" ".env" >nul

del /f /q .server-port .server-status .server-error 2>nul

echo [2/3] Starting Photorium server engine...
start "Photorium Server Engine" /min cmd /k "npm start"

echo [3/3] Waiting for server port binding and readiness...
set ATTEMPT=0
set PORT=3000

:WAIT_READY
set /a ATTEMPT+=1
if %ATTEMPT% geq 45 goto TIMEOUT_ERROR

timeout /t 1 /nobreak >nul

if exist ".server-error" goto SERVER_CRASH

if exist ".server-port" set /p PORT=<.server-port

powershell -NoProfile -Command "$wc = New-Object System.Net.WebClient; try { $res = $wc.DownloadString('http://127.0.0.1:' + $env:PORT + '/api/health'); if ($res -match 'ok') { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel% neq 0 goto WAIT_READY

echo.
echo ========================================================
echo  SUCCESS! Photorium is running at http://localhost:%PORT%
echo  Opening studio window...
echo ========================================================
echo.

set "URL=http://localhost:%PORT%"

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" goto LAUNCH_EDGE_X86
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" goto LAUNCH_EDGE
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" goto LAUNCH_CHROME
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" goto LAUNCH_CHROME_X86

start "" "%URL%"
exit /b 0

:LAUNCH_EDGE_X86
start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL%
exit /b 0

:LAUNCH_EDGE
start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL%
exit /b 0

:LAUNCH_CHROME
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL%
exit /b 0

:LAUNCH_CHROME_X86
start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%URL%
exit /b 0

:SERVER_CRASH
echo.
echo [ERROR] Server encountered a startup error:
type .server-error
echo.
pause
exit /b 1

:TIMEOUT_ERROR
echo.
echo [ERROR] Server readiness timed out after 45 seconds.
if exist ".server-error" type .server-error
if not exist ".server-error" echo Check the minimized Photorium Server Engine window in your taskbar.
echo.
pause
exit /b 1
