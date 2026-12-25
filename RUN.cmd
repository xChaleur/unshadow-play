@echo off
if not exist "%LOCALAPPDATA%\SegraOurs\app\UnShadow Play.exe" (
  echo Not built yet. Open BUILD.cmd first.
  pause
  exit /b 1
)
start "" "%LOCALAPPDATA%\SegraOurs\app\UnShadow Play.exe"
