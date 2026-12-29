@echo off
rem The Cartographer. This window checks that everything is there, then starts the program in a small window of its own.
title The Cartographer
if "%~1"=="run" goto run
if "%~1"=="failed" goto failed
cd /d "%~dp0"
if not exist "%~dp0serveur.mjs" goto alone
where node >nul 2>nul
if errorlevel 1 goto nonode
call node -e "process.exit(parseInt(process.versions.node)>=22?0:1)" >nul 2>nul
if errorlevel 1 goto oldnode
start "The Cartographer" /min cmd /c ""%~f0" run"
exit /b 0

:run
cd /d "%~dp0"
echo The Cartographer is running. Leave this window here while you draw: closing it stops the program. Your maps are saved as you go.
call node serveur.mjs --ouvrir --repos 2>"%TEMP%\the-cartographer-says.txt"
if errorlevel 1 start "The Cartographer" cmd /c ""%~f0" failed"
exit

:failed
echo.
echo The Cartographer could not start. This is what it says:
echo.
type "%TEMP%\the-cartographer-says.txt"
echo.
echo If this does not help, tell us: https://github.com/LeyZee/the-cartographer/issues
echo.
pause
exit

:alone
echo.
echo This file is alone: the rest of The Cartographer is not beside it.
echo If you opened it from inside the ZIP, close this window, right-click the ZIP, choose "Extract All",
echo then open The Cartographer in the folder that appears.
echo.
pause
exit /b 1

:nonode
echo.
echo Node.js was not found. It is the free engine that runs The Cartographer.
echo Install the version marked LTS from https://nodejs.org, then open The Cartographer again.
echo.
pause
exit /b 1

:oldnode
echo.
echo The Node.js of this computer is too old. The Cartographer needs version 22 or later. Yours is:
call node --version
echo Install the version marked LTS from https://nodejs.org, then open The Cartographer again.
echo.
pause
exit /b 1
