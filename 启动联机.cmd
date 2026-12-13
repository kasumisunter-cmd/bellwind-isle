@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo 创建联机房间需要 Node.js，建议安装 22.14 或更高版本。
  echo 直接打开 index.html 也能玩单人冒险和同屏双人。
  pause
  popd
  exit /b 1
)
node.exe server.cjs --lan --open
if errorlevel 1 pause
popd
endlocal
