@echo off
setlocal DisableDelayedExpansion
set "petapp=Qunxing.exe"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "petapp=Qunxing-arm64.exe"
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "petapp=Qunxing-arm64.exe"
if not exist "%~dp0bin\%petapp%" (
    echo Please extract the entire Qunxing-Codex-Install.zip first.
    pause
    exit /b 2
)
"%~dp0bin\%petapp%" __ACTION__
exit /b %errorlevel%
