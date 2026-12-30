@echo off
setlocal
cd /d "%~dp0"
if not exist backend\server.exe (
    call backend\build.bat
    if errorlevel 1 exit /b 1
    cd /d "%~dp0"
)
if not exist backend\static mkdir backend\static
copy /Y index.html backend\static\ >nul || exit /b 1
copy /Y db.json backend\static\ >nul || exit /b 1
for %%D in (assets css js pages) do (
    xcopy "%%D" "backend\static\%%D" /E /I /Y /Q >nul || exit /b 1
)
set "BNQ_HOST=127.0.0.1"
start "" /B backend\server.exe
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8080"
pause >nul
