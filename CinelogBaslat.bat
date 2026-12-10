@echo off
chcp 65001 >nul
title Cinelog Baslatici
cd /d "%~dp0web"

where node >nul 2>&1
if errorlevel 1 (
    echo [HATA] Node.js bulunamadi. Lutfen https://nodejs.org adresinden LTS surumunu kurun.
    pause
    exit /b 1
)

if not exist ".env" (
    echo .env dosyasi olusturuluyor...
    copy /y ".env.example" ".env" >nul
)

if not exist "node_modules" (
    echo Bagimliliklar yukleniyor ^(ilk seferde biraz surebilir^)...
    call npm install
    if errorlevel 1 (
        echo [HATA] npm install basarisiz oldu.
        pause
        exit /b 1
    )
)

echo.
echo Veri tabani baglantisi kontrol ediliyor...
node test-baglanti.js
if errorlevel 1 (
    echo.
    echo [UYARI] Veri tabanina baglanilamadi. Yukaridaki ipucuna bakin.
    echo Yine de web arayuzu aciliyor ^(tarayicida hata detayini gorebilirsiniz^)...
    echo.
)

set "APP_PORT=3000"
for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    if /i "%%A"=="PORT" if not "%%B"=="" set "APP_PORT=%%B"
)

echo Cinelog baslatiliyor: http://localhost:%APP_PORT%
echo Kapatmak icin bu pencereyi kapatabilirsiniz.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%APP_PORT%"
node server.js
pause
