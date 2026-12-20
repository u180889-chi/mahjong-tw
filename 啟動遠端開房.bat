@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 台灣 16 張麻將 - 遠端開房通道

echo ==================================================
echo   台灣 16 張麻將 - 一鍵啟動遠端連線伺服器
echo ==================================================
echo.

powershell -NoProfile -Command "try { Invoke-RestMethod http://127.0.0.1:3000/health -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo [1/2] 啟動本機麻將伺服器 ^(http://localhost:3000^)...
  start "Mahjong Server" cmd /k "cd /d ""%~dp0"" && node server.js"
  timeout /t 2 /nobreak >nul
) else (
  echo [1/2] 偵測到本機伺服器已在 port 3000 運行中。
)

echo [2/2] 啟動公開 HTTPS/WSS 遠端通道 ^(localhost.run^)...
echo 請複製下方出現的 https://xxxx.app.lhr.life 網址分享給朋友！
echo （若覺得免費通道較慢，也可改裝 cloudflared：cloudflared tunnel --url http://127.0.0.1:3000）
echo （關閉此視窗即停止遠端連線）
echo.
ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:3000 nokey@localhost.run
pause
