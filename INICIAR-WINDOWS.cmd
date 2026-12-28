@echo off
setlocal
cd /d "%~dp0"
title EPREST 5.1 - Portal local
echo.
echo   EPREST - Escola da Prevencao
echo   Portal local para testes
echo.
where node.exe >nul 2>&1
if errorlevel 1 goto precisa_node
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||(a===22&&b>=14)?0:1)"
if errorlevel 1 goto precisa_node
where npm.cmd >nul 2>&1
if errorlevel 1 goto precisa_node
if exist "node_modules\next\dist\bin\next" if exist "node_modules\@fontsource-variable\montserrat\index.css" if exist "node_modules\google-auth-library\package.json" if exist "node_modules\pdf-lib\package.json" if exist "node_modules\sharp\package.json" if exist "node_modules\parse5\package.json" goto preparar
echo Instalando dependencias. Aguarde a primeira instalacao.
call npm.cmd ci
if errorlevel 1 goto falha
:preparar
set "NEXT_TELEMETRY_DISABLED=1"
set "PORT=3000"
if exist ".next\BUILD_ID" if exist ".next\eprest-local-5.1" goto iniciar
echo Preparando o portal 5.1 para a primeira abertura. Aguarde.
call npm.cmd run build
if errorlevel 1 goto falha
> ".next\eprest-local-5.1" echo 5.1
:iniciar
echo.
echo Abra http://127.0.0.1:3000 quando o servidor indicar Ready.
echo Para encerrar, pressione Ctrl+C nesta janela.
echo.
call npm.cmd start
if errorlevel 1 goto falha
exit /b 0
:precisa_node
echo Instale o Node.js 24 com o npm a partir de https://nodejs.org/
echo Feche esta janela e execute o arquivo de novo.
pause
exit /b 1
:falha
echo Confira a mensagem acima. Para suporte, consulte o README.md.
pause
exit /b 1
