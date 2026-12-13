@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 20+ is required. Download from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules\electron\dist" (
  echo Installing dependencies and Electron binary...
  call npm install --include=dev --no-audit --no-fund
  if errorlevel 1 (
    echo [ERROR] npm install failed. Make sure VPN/internet is active and try again.
    pause
    exit /b 1
  )
)

echo Building Windows .exe (Portable + Installer)...
call npm run dist:win
if errorlevel 1 (
  echo [ERROR] Windows .exe build failed.
  pause
  exit /b 1
)

echo.
echo Done! Built files are in the "release" folder:
dir /b "release\*.exe" 2>nul
explorer "release"
pause
