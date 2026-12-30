@echo off
chcp 65001 >nul
cd /d "%~dp0static"
taskkill /F /IM server.exe >nul 2>&1
echo Dang khoi dong BNQ LMS Server tai http://127.0.0.1:8080 ...
start "" /B server.exe
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8080"
echo BNQ LMS dang chay! Khong dong cua so nay neu muon giu server hoat dong.
pause >nul
