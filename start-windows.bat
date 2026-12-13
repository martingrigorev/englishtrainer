@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 20+ is required. Download from https://nodejs.org/
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo Created .env from .env.example.
    echo Please paste your GEMINI_API_KEY into .env, save it, and press any key to continue...
    start "" notepad ".env"
    pause
  )
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install --include=dev --no-audit --no-fund
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo Building frontend...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Frontend build failed.
    pause
    exit /b 1
  )
)

if not exist "dist-server\server.mjs" (
  echo Building server...
  call npm run build:server
  if errorlevel 1 (
    echo [ERROR] Server build failed.
    pause
    exit /b 1
  )
)

echo Starting English Trainer on http://localhost:3030 ...
node scripts\start-windows.mjs
pause
