@echo off
setlocal
cd /d "%~dp0"
py -3.12 -c "import sys" >nul 2>&1
if errorlevel 1 (
  echo Python 3.12 nao encontrado. Instale Python 3.12 64-bit com o Python Launcher.
  pause
  exit /b 1
)
if not exist ".venv312\Scripts\python.exe" (
  py -3.12 -m venv .venv312
  if errorlevel 1 goto erro
)
.venv312\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto erro
.venv312\Scripts\python.exe -m streamlit run app.py
if errorlevel 1 goto erro
exit /b 0
:erro
echo.
echo Nao foi possivel concluir. Envie uma captura da mensagem acima.
pause
exit /b 1
