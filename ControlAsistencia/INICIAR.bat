@echo off
title Control de Asistencia
cd /d "%~dp0"
echo Iniciando Control de Asistencia...
echo (Se abrira el navegador en unos segundos)
start "" /min cmd /c "timeout /t 3 >nul & start http://localhost:8080"
node.exe server.js
echo.
echo ============================================================
echo  El programa se detuvo. Revisa el mensaje de arriba.
echo  Presiona una tecla para cerrar esta ventana.
echo ============================================================
pause >nul
