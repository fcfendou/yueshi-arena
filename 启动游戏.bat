@echo off
chcp 65001 >nul
title 月蚀祭坛 - 神武月 VS 战无炎
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel% neq 0 (
  echo.
  echo 未检测到 Python。请安装 Python 3，或使用任意静态服务器打开本目录：
  echo   npx serve .
  echo 然后访问对应地址。
  echo.
  pause
  exit /b 1
)
echo.
echo   ================================================
echo      月蚀祭坛 · 神武月 VS 战无炎
echo      本地服务： http://127.0.0.1:8765/
echo      关闭本窗口即可停止服务
echo   ================================================
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8765/"
python -m http.server 8765 --bind 127.0.0.1
