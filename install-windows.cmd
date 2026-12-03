@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "root=%~dp0"
set "platform=%~1"
if not defined platform (
  if /i "%PROCESSOR_ARCHITECTURE%"=="x86" set "platform=win-x86"
  if /i "%PROCESSOR_ARCHITECTURE%"=="AMD64" set "platform=win-x64"
  if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "platform=win-arm64"
  if /i "%PROCESSOR_ARCHITEW6432%"=="AMD64" set "platform=win-x64"
  if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "platform=win-arm64"
)
if /i not "%platform%"=="win-x86" if /i not "%platform%"=="win-x64" if /i not "%platform%"=="win-arm64" goto usage
set "version=%~2"
if not defined version set "version=1.99.1"
set version| "%SystemRoot%\System32\findstr.exe" /i /r /x "version=[0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*" >nul || goto usage
set "pack=%root%"
if not "%version%"=="1.99.1" set "pack=%root%versions\%version%\"
if not exist "%pack%scripts\plans\%platform%.txt" goto usage
set "base=%root%.kit\%version%"
set "dest=%base%\%platform%"
set "stage=%dest%.installing"
if exist "%dest%\rust\bin\rustc.exe" (
  "%SystemRoot%\System32\fc.exe" /b "%pack%scripts\plans\%platform%.txt" "%dest%\install-plan.txt" >nul 2>nul || (echo Install plan changed. Move "%dest%" to a backup folder and rerun the installer. & exit /b 1)
  echo Already installed at "%dest%".
  exit /b 0
)
if not exist "%base%" mkdir "%base%" || exit /b 1
mkdir "%stage%" || (echo An installation is in progress or was interrupted at "%stage%". & exit /b 1)
pushd "%pack%" || goto failure
set "decoder="
if /i not "%platform%"=="win-arm64" (
  call :prepare_decoder
  if errorlevel 1 goto failure
)
for /f "usebackq tokens=1-5 delims=|" %%A in ("scripts\plans\%platform%.txt") do (
  call :unpack "%%A" "%%B" "%%C" "%%D" "%%E"
  if errorlevel 1 goto failure
)
"%stage%\rust\bin\rustc.exe" --version | "%SystemRoot%\System32\findstr.exe" /b /l /c:"rustc %version% " >nul || goto failure
if exist "%stage%\archive.tmp" del "%stage%\archive.tmp"
if exist "%stage%\component.tar" del "%stage%\component.tar"
copy /y "%pack%scripts\plans\%platform%.txt" "%stage%\install-plan.txt" >nul || goto failure
popd
move "%stage%" "%dest%" >nul || exit /b 1
echo Installed at "%dest%".
echo In your build prompt run: call "%root%activate-windows.cmd" %platform% %version%
exit /b 0

:prepare_decoder
set "xzdir=bin_x86-64"
if /i "%platform%"=="win-x86" set "xzdir=bin_i686-sse2"
set "xzpackage=%root%payload\xz\xz-5.8.4-windows.zip"
"%SystemRoot%\System32\certutil.exe" -hashfile "%xzpackage%" SHA256 | "%SystemRoot%\System32\findstr.exe" /i /x /l /c:"f31af7638391ecf286d48bc8555ce6e131691a1c52a9e44303bce57069e9de56" >nul || (echo XZ package checksum failed. & exit /b 1)
mkdir "%stage%\xz" || exit /b 1
"%SystemRoot%\System32\tar.exe" -xf "%xzpackage%" -C "%stage%\xz" "%xzdir%/xz.exe" "%xzdir%/liblzma.dll" || exit /b 1
set "decoder=%stage%\xz\%xzdir%\xz.exe"
"%decoder%" --version || exit /b 1
exit /b 0

:unpack
set "pieces=%~1"
set "pieces=%pieces:/=\%"
set "archive=%pieces%"
if not "%pieces:+=%"=="%pieces%" (
  copy /y /b %pieces% "%stage%\archive.tmp" >nul || exit /b 1
  set "archive=%stage%\archive.tmp"
)
"%SystemRoot%\System32\certutil.exe" -hashfile "%archive%" SHA256 | "%SystemRoot%\System32\findstr.exe" /i /x /l /c:"%~2" >nul || (echo Checksum failed on %pieces% & exit /b 1)
if not exist "%stage%\%~3" mkdir "%stage%\%~3" || exit /b 1
echo Installing %pieces%
if defined decoder if not "%pieces:.tar.xz=%"=="%pieces%" (
  "%decoder%" --decompress --stdout < "%archive%" > "%stage%\component.tar" || exit /b 1
  set "archive=%stage%\component.tar"
)
if "%~5"=="*" (
  "%SystemRoot%\System32\tar.exe" -xf "%archive%" -C "%stage%\%~3" --strip-components=%~4 --exclude "*/manifest.in"
) else (
  "%SystemRoot%\System32\tar.exe" -xf "%archive%" -C "%stage%\%~3" --strip-components=%~4 --exclude "*/manifest.in" "%~5"
)
exit /b %errorlevel%

:failure
echo Installation failed. Check the first error above.
popd
rmdir /s /q "%stage%"
exit /b 1

:usage
echo Usage: install-windows.cmd [win-x64^|win-arm64^|win-x86] [Rust version]
exit /b 2
