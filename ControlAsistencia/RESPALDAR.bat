@echo off
title Respaldo - Control de Asistencia
cd /d "%~dp0"
echo Creando respaldo de los datos...
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HHmm"') do set STAMP=%%i
robocopy datos "respaldos\%STAMP%" /E >nul
echo.
echo ============================================================
echo  Respaldo creado en:  respaldos\%STAMP%
echo.
echo  RECOMENDACION: copia esa carpeta a un USB o a la laptop
echo  de respaldo, para no perder los datos si esta PC falla.
echo ============================================================
echo.
pause
