@echo off
chcp 65001 > nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale a versao LTS em https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo Instalando dependencias pela primeira vez...
  call npm install
  if errorlevel 1 (
    echo Falha ao instalar. Verifique internet e Node.js LTS.
    pause
    exit /b 1
  )
)
echo Abrindo MnemoWorld em http://localhost:5173
start "" http://localhost:5173
call npm run dev
pause
