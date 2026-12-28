@echo off
title Iskwirrel
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed, so opening Iskwirrel straight from its file.
  start "" "index.html"
  timeout /t 4 >nul
  exit /b
)
node server.js --open
if errorlevel 1 pause
