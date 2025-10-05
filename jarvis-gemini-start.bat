@echo off
echo ==========================================
echo    JARVIS AI - GEMINI POWERED VERSION
echo ==========================================
echo.
echo Starting JARVIS with Google Gemini AI...
echo Model: gemini-2.5-flash
echo.

cd /d "d:\Tejas\server"

echo Checking dependencies...
call npm install --silent

echo.
echo Starting backend server...
start "JARVIS Backend" cmd /k "node index.js"

timeout /t 3 /nobreak >nul

echo Starting frontend...
cd /d "d:\Tejas\client"
call npm start

echo.
echo ==========================================
echo    JARVIS AI System Started Successfully
echo ==========================================
pause