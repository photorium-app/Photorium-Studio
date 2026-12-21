@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Photorium - Build Standalone Windows EXE / MSI
color 0A

echo ========================================================
echo   BUILDING PHOTORIUM STUDIO WINDOWS DISTRIBUTION ZIP
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 goto NO_NODE

where cargo >nul 2>nul
if %errorlevel% neq 0 goto NO_CARGO

goto BUILD_BUNDLE

:NO_NODE
echo.
echo [ERROR] Node.js 18+ is required. Install from https://nodejs.org/
echo.
pause
exit /b 1

:NO_CARGO
echo.
echo [ERROR] Rust toolchain (cargo) is required to compile Photorium.exe / .msi.
echo Install Rust from https://rustup.rs/ and Visual Studio Build Tools, then run again.
echo.
pause
exit /b 1

:BUILD_BUNDLE
if not exist "node_modules" call npm install --legacy-peer-deps --no-fund --no-audit

echo.
echo [1/2] Building production web bundle...
call npm run build
if %errorlevel% neq 0 goto BUILD_FAIL

echo.
echo [2/2] Packaging standalone Windows EXE / MSI installer via Tauri...
call npx tauri build
if %errorlevel% neq 0 goto TAURI_FAIL

echo.
echo ========================================================
echo  [SUCCESS] Photorium Windows executable built!
echo  Check src-tauri\target\release\bundle\ for output files.
echo ========================================================
echo.
pause
exit /b 0

:BUILD_FAIL
echo.
echo [ERROR] Production build failed. Check error output above.
echo.
pause
exit /b 1

:TAURI_FAIL
echo.
echo [ERROR] Tauri build failed. Check error output above.
echo.
pause
exit /b 1
