@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 24 LTS em nodejs.org e tente novamente. & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd (call npm ci || goto fail)
echo No navegador, use o endereco LAN abaixo para compartilhar o QR pelo Wi-Fi.
echo Para jogar sozinho, crie uma sala, entre pelo teclado e adicione bots.
call npm run dev
:fail
pause
