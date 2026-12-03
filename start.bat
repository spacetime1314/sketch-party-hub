@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ====================================================
echo   正在启动「画桌派对 · PartyHub」多人桌游服务
echo   启动后页面内点击「扫码联机」即可让同Wi-Fi手机扫码加入
echo ====================================================
start "" http://localhost:3000
node server/index.js
pause
