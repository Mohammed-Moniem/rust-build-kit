@echo off
setlocal EnableExtensions
if "%~2"=="" (
  echo Usage: prepare-msvc-layout.cmd path-to-vs_BuildTools.exe C:\VSLayout
  exit /b 2
)
set "bootstrap=%~f1"
set "layout=%~f2"
if not exist "%bootstrap%" exit /b 2
"%bootstrap%" --layout "%layout%" --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.VC.14.44.17.14.x86.x64 --add Microsoft.VisualStudio.Component.VC.14.44.17.14.ARM64 --add Microsoft.VisualStudio.Component.Windows11SDK.26100 --lang en-US --wait || exit /b 1
"%layout%\vs_BuildTools.exe" --layout "%layout%" --verify --wait || exit /b 1
echo Verified the internal Visual Studio layout at "%layout%".
