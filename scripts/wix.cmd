@echo off
"%RUST_KIT%\dotnet\dotnet.exe" "%RUST_KIT%\wix\wix.dll" %*
exit /b %errorlevel%
