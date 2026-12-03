@echo off
set "_kit_platform=%~1"
if not defined _kit_platform (
  if /i "%PROCESSOR_ARCHITECTURE%"=="x86" set "_kit_platform=win-x86"
  if /i "%PROCESSOR_ARCHITECTURE%"=="AMD64" set "_kit_platform=win-x64"
  if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "_kit_platform=win-arm64"
  if /i "%PROCESSOR_ARCHITEW6432%"=="AMD64" set "_kit_platform=win-x64"
  if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "_kit_platform=win-arm64"
)
set "_kit_version=%~2"
if not defined _kit_version set "_kit_version=1.99.1"
set "RUST_KIT=%~dp0.kit\%_kit_version%\%_kit_platform%"
if not exist "%RUST_KIT%\rust\bin\rustc.exe" (
  echo Run install-windows.cmd %_kit_platform% %_kit_version% first.
  exit /b 1
)
set "PATH=%RUST_KIT%\rust\bin;%RUST_KIT%\tools;%RUST_KIT%\git\cmd;%RUST_KIT%\binaryen\bin;%RUST_KIT%\cmake\bin;%RUST_KIT%\node;%RUST_KIT%\dotnet;%~dp0scripts;%PATH%"
set "RUST_SRC_PATH=%RUST_KIT%\rust\lib\rustlib\src\rust\library"
set "_kit_platform="
set "_kit_version="
exit /b 0
