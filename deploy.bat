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

:: 1. Compilar FRONTEND automaticamente
echo [1/5] Compilando FRONTEND (npm run build)...
cd /d C:\cdf-app\front
call npm run build
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al compilar el frontend.
    echo ------------------------------------------
    cd /d C:\cdf-app
    goto :error
)
cd /d C:\cdf-app
echo [*] Frontend compilado exitosamente.
echo.

:: 2. Empaquetar Frontend y Backend en archivos comprimidos (excluye node_modules)
echo [2/5] Empaquetando archivos para transferencia ultrarrapida...
if exist "C:\cdf-app\front.tar.gz" del /f /q "C:\cdf-app\front.tar.gz"
if exist "C:\cdf-app\backend.tar.gz" del /f /q "C:\cdf-app\backend.tar.gz"

tar -czf "C:\cdf-app\front.tar.gz" -C "C:\cdf-app\front\dist" .
tar --exclude=node_modules --exclude=.env --exclude=.idea --exclude=backups --exclude=scratch --exclude=*.sql --exclude=*.txt -czf "C:\cdf-app\backend.tar.gz" -C "C:\cdf-app\back" .
if not exist "C:\cdf-app\backend.tar.gz" (
    echo ERROR al empaquetar backend.
    goto :error
)
echo [*] Paquetes generados (Backend sin node_modules: ultraligero).
echo.

:: 3. Verificar si la clave SSH ya esta autorizada en la VM
echo [*] Verificando conexion SSH con la VM...
ssh -o BatchMode=yes -o ConnectTimeout=2 -p 2222 debian@127.0.0.1 "exit" >nul 2>&1
if errorlevel 1 (
    echo [*] Configurando clave SSH en la VM para acceso sin password...
    if not exist "%USERPROFILE%\.ssh\id_ed25519.pub" (
        ssh-keygen -t ed25519 -N "" -f "%USERPROFILE%\.ssh\id_ed25519" >nul 2>&1
    )
    type "%USERPROFILE%\.ssh\id_ed25519.pub" | ssh -p 2222 debian@127.0.0.1 "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
    echo.
)

:: 4. Transferir paquetes comprimidos a la VM por SCP
echo [3/5] Transfiriendo paquetes a la VM...
scp -P 2222 C:\cdf-app\front.tar.gz C:\cdf-app\backend.tar.gz debian@127.0.0.1:/tmp/
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al transferir los paquetes.
    echo ------------------------------------------
    goto :error
)
echo [*] Paquetes transferidos exitosamente.
echo.

:: 5. Extraer e instalar con SUDO en /opt/cdf-backend y Nginx
echo [4/5] Instalando archivos con SUDO en la VM...
ssh -p 2222 debian@127.0.0.1 "echo '%VM_PASS%' | sudo -S bash -c 'mkdir -p /opt/cdf-backend && tar -xzf /tmp/backend.tar.gz -C /opt/cdf-backend/ && chown -R root:root /opt/cdf-backend && cd /opt/cdf-backend && sed -i \"s/DB_PORT=3307/DB_PORT=3306/\" /opt/cdf-backend/.env 2>/dev/null && if [ ! -d node_modules ]; then npm install --omit=dev; fi && mkdir -p /var/www/cdf-app && tar -xzf /tmp/front.tar.gz -C /var/www/cdf-app/ && chown -R www-data:www-data /var/www/cdf-app && chmod -R 755 /var/www/cdf-app && if [ -d /var/www/html ]; then tar -xzf /tmp/front.tar.gz -C /var/www/html/ 2>/dev/null && chown -R www-data:www-data /var/www/html 2>/dev/null; fi && rm -f /tmp/backend.tar.gz /tmp/front.tar.gz'"
if errorlevel 1 (
    echo.
    echo ------------------------------------------
    echo ERROR al instalar archivos con sudo.
    echo ------------------------------------------
    goto :error
)
echo [*] Instalacion completada.
echo.

:: 6. Reiniciar servicios
echo [5/5] Reiniciando servicios con SUDO...
ssh -p 2222 debian@127.0.0.1 "echo '%VM_PASS%' | sudo -S systemctl restart cdf-backend.service"
if errorlevel 1 (
    echo AVISO: No se pudo reiniciar cdf-backend.service.
)

ssh -p 2222 debian@127.0.0.1 "echo '%VM_PASS%' | sudo -S systemctl reload nginx"
if errorlevel 1 (
    echo AVISO: No se pudo recargar Nginx.
)

:: 7. Limpiar temporales locales
if exist "C:\cdf-app\front.tar.gz" del /f /q "C:\cdf-app\front.tar.gz"
if exist "C:\cdf-app\backend.tar.gz" del /f /q "C:\cdf-app\backend.tar.gz"

echo.
echo ==========================================
echo       DEPLOY COMPLETADO EXITOSAMENTE
echo ==========================================
goto :fin

:error
if exist "C:\cdf-app\front.tar.gz" del /f /q "C:\cdf-app\front.tar.gz"
if exist "C:\cdf-app\backend.tar.gz" del /f /q "C:\cdf-app\backend.tar.gz"
echo.
echo ==========================================
echo       EL PROCESO SE DETUVO CON ERRORES
echo ==========================================

:fin
echo.
echo Presione cualquier tecla para salir...
pause > nul
