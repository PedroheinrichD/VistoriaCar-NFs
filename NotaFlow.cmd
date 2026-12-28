@echo off
title NotaFlow
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale em https://nodejs.org e abra o NotaFlow novamente.
  pause
  exit /b 1
)

if not exist node_modules\playwright (
  echo Instalando o NotaFlow...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

echo NotaFlow aberto. Minimize esta janela, mas nao a feche enquanto usar o painel.
node src\index.js
if errorlevel 1 pause
