@echo off
setlocal enabledelayedexpansion

echo ==========================================
echo       DEPLOY CDF (FRONT + BACKEND)
echo ==========================================
echo.

echo [1/5] Asegurando directorio remoto en la VM (/tmp/cdf-front)...
ssh -p 2222 debian@127.0.0.1 "mkdir -p /tmp/cdf-front"

echo.
echo [2/5] Copiando FRONTEND compilado a /tmp/cdf-front...
scp -P 2222 -r C:\cdf-app\front\dist\* debian@127.0.0.1:/tmp/cdf-front

if errorlevel 1 (
    echo.
    echo ERROR: Fallo la copia del frontend.
    pause
    exit /b 1
)

echo.
echo [3/5] Copiando BACKEND a /opt/cdf-backend/...
scp -P 2222 -r C:\cdf-app\back\* debian@127.0.0.1:/opt/cdf-backend/

if errorlevel 1 (
    echo.
    echo ERROR: Fallo la copia del backend.
    pause
    exit /b 1
)

echo.
echo [4/5] Reiniciando CDF Backend...
ssh -p 2222 debian@127.0.0.1 "sudo systemctl restart cdf-backend.service"

if errorlevel 1 (
    echo.
    echo ERROR: Fallo al reiniciar CDF Backend.
    pause
    exit /b 1
)

echo.
echo [5/5] Recargando Nginx...
ssh -p 2222 debian@127.0.0.1 "sudo systemctl reload nginx"

if errorlevel 1 (
    echo.
    echo ERROR: Fallo al recargar Nginx.
    pause
    exit /b 1
)

echo.
echo ==========================================
echo       DEPLOY COMPLETADO CORRECTAMENTE
echo ==========================================
echo.

pause
