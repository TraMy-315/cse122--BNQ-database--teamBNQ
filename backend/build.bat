@echo off
setlocal
cd /d "%~dp0"
echo Building BNQ C++ Backend Server...
g++ -std=c++20 -O2 -static server.cpp -o server.exe -lsqlite3 -lz -lws2_32 -lwinhttp -lbcrypt
if %ERRORLEVEL% NEQ 0 (
    echo Build failed!
    exit /b %ERRORLEVEL%
)
echo Build succeeded: %~dp0server.exe
endlocal
