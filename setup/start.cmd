@echo off
rem Starts The Cartographer without its own small program, for whoever has an antivirus that takes that program away.
rem Only two known programs run here: Node.js, signed by its makers, then your own Microsoft Edge or Google Chrome.
title The Cartographer
if "%~1"=="run" goto run
if "%~1"=="failed" goto failed
cd /d "%~dp0"
if not exist "%~dp0..\runtime\node\node.exe" goto alone
start "The Cartographer" /min cmd /c ""%~f0" run"
exit /b 0

:run
cd /d "%~dp0"
echo The Cartographer is running. Leave this window here while you draw: closing it stops the program. Your maps are saved as you go.
"%~dp0..\runtime\node\node.exe" serveur.mjs --ouvrir --repos 2>"%TEMP%\the-cartographer-says.txt"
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
echo The rest of The Cartographer is not beside this file.
echo If you opened it from inside the ZIP, close this window, right-click the ZIP, choose "Extract All",
echo then open The Cartographer in the folder that appears.
echo.
pause
exit /b 1
