@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "host=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "host=%PROCESSOR_ARCHITEW6432%"
set "arch="
if /i "%host%"=="AMD64" set "arch=x64"
if /i "%host%"=="ARM64" set "arch=arm64"
if /i "%host%"=="x86" set "arch=x86"
if defined RUST_KIT_SPEECH_ARCH set "arch=%RUST_KIT_SPEECH_ARCH%"
set "version=v24.21.0"
set "hash="
if "%arch%"=="arm64" set "hash=8779b1bde1d39f8d420e3b57aa657b39891af434d3de44a919044cec06785921"
if "%arch%"=="x64" set "hash=158f7685b44de51f6c0df1d153526cbcd3e1bc739a8dfc607721cef75de9e541"
if "%arch%"=="x86" (
  set "version=v22.23.5"
  set "hash=9c01245683c87e3f81eedfbad82c1665611749627cd1b0b5a42921db9361b4a6"
)
if not defined hash (
  echo Unsupported Windows architecture. 1>&2
  exit /b 1
)
set "name=node-%version%-win-%arch%"
set "archive=%~dp0..\payload\node\%name%.zip"
set "cache=%~dp0..\.kit\speech\%name%"
if exist "%cache%\node.exe" goto run
"%SystemRoot%\System32\certutil.exe" -hashfile "%archive%" SHA256 | "%SystemRoot%\System32\findstr.exe" /i /x /c:"%hash%" >nul
if errorlevel 1 (
  echo Bundled Node archive failed checksum. 1>&2
  exit /b 1
)
if not exist "%cache%" mkdir "%cache%"
set "stage=%cache%\stage-%RANDOM%-%RANDOM%"
mkdir "%stage%" || exit /b 1
"%SystemRoot%\System32\tar.exe" -xf "%archive%" -C "%stage%" "%name%/node.exe" || exit /b 1
move /y "%stage%\%name%\node.exe" "%cache%\node.exe" >nul
if not exist "%cache%\node.exe" exit /b 1
rmdir "%stage%\%name%"
rmdir "%stage%"
:run
"%cache%\node.exe" "%~dp0run.mjs" %*
exit /b %errorlevel%
