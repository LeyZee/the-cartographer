@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install version 22 or later from https://nodejs.org, then try again.
  pause
  exit /b 1
)
start "The Cartographer" /min node serveur.mjs --ouvrir --repos
