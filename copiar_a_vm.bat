@echo off
setlocal enabledelayedexpansion

echo ==========================================
echo     COPIAR FRONT Y BACK A LA VM (CDF)
echo ==========================================
echo.

set /p BUILD="Deseas compilar el frontend (npm run build) antes de transferir? (S/n): "
if /i "%BUILD%"=="n" (
    echo [INFO] Omitiendo compilacion del frontend...
) else (
    echo.
    echo [0/4] Compilando frontend (Vite build)...
    call npm --prefix C:\cdf-app\front run build
    if errorlevel 1 (
        echo.
        echo ERROR: Fallo la compilacion del frontend.
        pause
        exit /b 1
    )
)

echo.
echo [1/4] Asegurando directorio remoto en la VM (/tmp/cdf-front)...
ssh -p 2222 debian@127.0.0.1 "mkdir -p /tmp/cdf-front"

echo.
echo [2/4] Copiando FRONTEND compilado a /tmp/cdf-front...
scp -P 2222 -r C:\cdf-app\front\dist\* debian@127.0.0.1:/tmp/cdf-front

if errorlevel 1 (
    echo.
    echo ERROR: Fallo la copia del frontend.
    pause
    exit /b 1
)

echo.
echo [3/4] Copiando BACKEND a /opt/cdf-backend/...
scp -P 2222 -r C:\cdf-app\back\* debian@127.0.0.1:/opt/cdf-backend/

if errorlevel 1 (
    echo.
    echo ERROR: Fallo la copia del backend.
    pause
    exit /b 1
)

echo.
echo [4/4] Reiniciando servicios en la VM (Backend y Nginx)...
ssh -p 2222 debian@127.0.0.1 "sudo systemctl restart cdf-backend.service && sudo systemctl reload nginx"

if errorlevel 1 (
    echo.
    echo AVISO: No se pudieron reiniciar los servicios automaticamente. Verifica credenciales sudo o servicios en la VM.
)

echo.
echo ==========================================
echo       TRANSFERENCIA COMPLETADA EXITOSAMENTE
echo ==========================================
echo.
pause
