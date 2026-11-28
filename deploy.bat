@echo off
title DEPLOY CDF (FRONT + BACKEND)

echo ==========================================
echo       DEPLOY CDF (FRONT + BACKEND)
echo ==========================================
echo.

:: Solicitar la contrasena una sola vez al inicio
set "VM_PASS="
set /p VM_PASS="Ingrese la contrasena de la VM (debian): "
if "%VM_PASS%"=="" (
    echo.
    echo ERROR: Debe ingresar la contrasena.
    goto :error
)
echo.

:: 1. Verificar si la clave SSH ya esta autorizada en la VM
echo [*] Verificando autenticacion SSH...
ssh -o BatchMode=yes -o ConnectTimeout=2 -p 2222 debian@127.0.0.1 "exit" >nul 2>&1
if errorlevel 1 (
    echo [*] Configurando clave SSH en la VM para no volver a pedir contrasena...
    if not exist "%USERPROFILE%\.ssh\id_ed25519.pub" (
        ssh-keygen -t ed25519 -N "" -f "%USERPROFILE%\.ssh\id_ed25519" >nul 2>&1
    )
    echo (Si la consola solicita la contrasena por unica vez a continuacion, ingresela)
    type "%USERPROFILE%\.ssh\id_ed25519.pub" | ssh -p 2222 debian@127.0.0.1 "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
    echo.
)

:: 2. Asegurar directorios temporales en la VM con permisos para el usuario debian
ssh -p 2222 debian@127.0.0.1 "mkdir -p /tmp/cdf-front /tmp/cdf-backend" >nul 2>&1

:: 3. Copiar FRONTEND a /tmp/cdf-front
echo [1/4] Copiando FRONTEND a /tmp/cdf-front...
scp -P 2222 -r C:\cdf-app\front\dist\* debian@127.0.0.1:/tmp/cdf-front/
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al transferir el frontend.
    echo ------------------------------------------
    goto :error
)

:: 4. Copiar BACKEND a /tmp/cdf-backend (permite transferir sin requerir privilegios de root en scp)
echo.
echo [2/4] Copiando BACKEND a /tmp/cdf-backend...
scp -P 2222 -r C:\cdf-app\back\* debian@127.0.0.1:/tmp/cdf-backend/
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al transferir el backend.
    echo ------------------------------------------
    goto :error
)

:: 5. Instalar BACKEND en /opt/cdf-backend/ y actualizar frontend con SUDO
echo.
echo [3/4] Instalando archivos en /opt/cdf-backend con SUDO...
ssh -p 2222 debian@127.0.0.1 "echo '%VM_PASS%' | sudo -S bash -c 'mkdir -p /opt/cdf-backend && cp -rf /tmp/cdf-backend/* /opt/cdf-backend/ && chown -R root:root /opt/cdf-backend && if [ -d /var/www/html ]; then cp -rf /tmp/cdf-front/* /var/www/html/ 2>/dev/null; fi && if [ -d /var/www/cdf-front ]; then cp -rf /tmp/cdf-front/* /var/www/cdf-front/ 2>/dev/null; fi'"
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al instalar archivos con sudo.
    echo ------------------------------------------
    goto :error
)

:: 6. Reiniciar servicio backend y recargar nginx con SUDO
echo.
echo [4/4] Reiniciando servicios con SUDO...
ssh -p 2222 debian@127.0.0.1 "echo '%VM_PASS%' | sudo -S systemctl restart cdf-backend.service"
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo AVISO: No se pudo reiniciar cdf-backend.service.
    echo ------------------------------------------
)

ssh -p 2222 debian@127.0.0.1 "echo '%VM_PASS%' | sudo -S systemctl reload nginx"
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo AVISO: No se pudo recargar Nginx.
    echo ------------------------------------------
)

:: 7. Limpiar temporales
ssh -p 2222 debian@127.0.0.1 "rm -rf /tmp/cdf-backend/*" >nul 2>&1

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
