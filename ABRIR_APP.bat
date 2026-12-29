@echo off
echo Iniciando o aplicativo Contas...
start http://localhost:3000
python -m http.server 3000
pause
