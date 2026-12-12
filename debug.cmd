@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0tools\debug.ps1" %*
if errorlevel 1 (
    echo Debug failed.
    pause
    exit /b 1
)
