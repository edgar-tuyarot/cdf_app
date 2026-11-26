@echo off
title DEPLOY CDF (FRONT + BACKEND)

echo ==========================================
echo       DEPLOY CDF (FRONT + BACKEND)
echo ==========================================
echo.

echo [1/4] Copiando FRONTEND a /tmp/cdf-front...
scp -P 2222 -r C:\cdf-app\front\dist\* debian@127.0.0.1:/tmp/cdf-front
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al transferir el frontend.
    echo ------------------------------------------
    goto :error
)

echo.
echo [2/4] Copiando BACKEND a /opt/cdf-backend/...
scp -P 2222 -r C:\cdf-app\back\* debian@127.0.0.1:/opt/cdf-backend/
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al transferir el backend.
    echo ------------------------------------------
    goto :error
)

echo.
echo [3/4] Reiniciando CDF Backend...
ssh -p 2222 debian@127.0.0.1 "sudo systemctl restart cdf-backend.service"
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo AVISO: No se pudo reiniciar el backend.
    echo ------------------------------------------
)

echo.
echo [4/4] Recargando Nginx...
ssh -p 2222 debian@127.0.0.1 "sudo systemctl reload nginx"
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo AVISO: No se pudo recargar Nginx.
    echo ------------------------------------------
)

echo.
echo ==========================================
echo       DEPLOY COMPLETADO EXITOSAMENTE
echo ==========================================
goto :fin

:error
echo.
echo ==========================================
echo       EL PROCESO SE DETUVO CON ERRORES
echo ==========================================

:fin
echo.
echo Presione cualquier tecla para salir...
pause > nul