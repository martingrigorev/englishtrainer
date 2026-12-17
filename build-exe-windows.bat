@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 exit /b 1
)

call npm run dist:win
if errorlevel 1 (
  echo Build failed!
  pause
  exit /b 1
)

echo.
echo Built files are in the release\ folder:
dir /b release\*.exe
pause
