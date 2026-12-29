@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js ^(>= 20^) is required but was not found in PATH.
  echo [ERROR] Se requiere Node.js ^(>= 20^) y no se encontro en el sistema.
  echo Download / Descarga: https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] First launch: installing dependencies / Primera ejecucion: instalando dependencias...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

if not exist "packages\studio\dist\index.js" (
  echo [INFO] Building Kawasaki AS Toolkit / Compilando Kawasaki AS Toolkit...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Build failed.
    pause
    exit /b 1
  )
)

echo Launching Kawasaki AS Toolkit Studio...
echo Abriendo Kawasaki AS Toolkit Studio...
node "packages\studio\dist\index.js" --open --tab=inspect
if errorlevel 1 pause
