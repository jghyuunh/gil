@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo This preview needs Node.js. Install it from https://nodejs.org and run this file again.
  pause
  exit /b
)
start "" http://localhost:4180
echo Portfolio preview is running. Close this window to stop it.
node tools\serve.mjs 4180
pause
